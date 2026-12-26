import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { validateGetTogetherGroup } from '@/lib/getTogetherValidation';
import GetTogetherActivity from '@/models/GetTogetherActivity';
import GetTogetherDestination from '@/models/GetTogetherDestination';
import GetTogetherGroup from '@/models/GetTogetherGroup';
import type { GetTogetherGroupDoc } from '@/models/GetTogetherGroup';
import GetTogetherInvitation from '@/models/GetTogetherInvitation';
import GetTogetherMembership from '@/models/GetTogetherMembership';
import GetTogetherPerson from '@/models/GetTogetherPerson';
import User from '@/models/User';

export const runtime = 'nodejs';

const GROUP_STATUS_QUERY: Record<string, 'ACTIVE' | 'ON_HOLD' | 'COMPLETED'> = {
  active: 'ACTIVE',
  on_hold: 'ON_HOLD',
  completed: 'COMPLETED',
};

export async function GET(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to load your plan groups.' }, { status: 401 });

    await connectToDatabase();
    const requestedStatus = new URL(request.url).searchParams.get('status') ?? 'all';
    if (requestedStatus !== 'all' && !GROUP_STATUS_QUERY[requestedStatus]) {
      return NextResponse.json({ error: 'Choose a valid group status filter.' }, { status: 400 });
    }

    const ownedGroups = await GetTogetherGroup.find({ userId: user.id }).select('_id createdAt').lean();
    if (ownedGroups.length) {
      await GetTogetherMembership.bulkWrite(ownedGroups.map((group) => ({
        updateOne: {
          filter: { groupId: group._id, userId: user.id },
          update: { $setOnInsert: { role: 'ADMIN', state: 'ACTIVE', joinedAt: group.createdAt ?? new Date() } },
          upsert: true,
        },
      })));
    }

    const myMemberships = await GetTogetherMembership.find({ userId: user.id, state: 'ACTIVE' }).select('groupId role').lean();
    const accessibleGroupIds = [...new Set([
      ...ownedGroups.map((group) => String(group._id)),
      ...myMemberships.map((membership) => String(membership.groupId)),
    ])];
    const groupQuery: Record<string, unknown> = { _id: { $in: accessibleGroupIds } };
    if (requestedStatus !== 'all') groupQuery.status = GROUP_STATUS_QUERY[requestedStatus];

    const groupDocuments = accessibleGroupIds.length
      ? await GetTogetherGroup.find(groupQuery).sort({ createdAt: 1 }).lean()
      : [];
    const groupIds = groupDocuments.map((group) => group._id);
    const personDocuments = groupIds.length
      ? await GetTogetherPerson.find({ groupId: { $in: groupIds } }).sort({ createdAt: 1 }).lean()
      : [];
    const memberships = groupIds.length
      ? await GetTogetherMembership.find({ groupId: { $in: groupIds }, state: 'ACTIVE' }).sort({ joinedAt: 1 }).lean()
      : [];
    const memberUserIds = [...new Set(memberships.map((membership) => String(membership.userId)))];
    const memberUsers = memberUserIds.length
      ? await User.find({ _id: { $in: memberUserIds } }).select('name email').lean()
      : [];
    const userById = new Map(memberUsers.map((member) => [String(member._id), member]));
    const adminGroupIds = groupDocuments
      .filter((group) => String(group.userId) === String(user.id)
        || myMemberships.some((membership) => String(membership.groupId) === String(group._id) && membership.role === 'ADMIN'))
      .map((group) => group._id);
    const invitations = adminGroupIds.length
      ? await GetTogetherInvitation.find({ groupId: { $in: adminGroupIds }, acceptedAt: null, revokedAt: null }).sort({ createdAt: -1 }).lean()
      : [];
    const destinations = groupIds.length
      ? await GetTogetherDestination.find({ groupId: { $in: groupIds } }).select('_id groupId').lean()
      : [];
    const recentActivities = groupIds.length
      ? await GetTogetherActivity.find({ groupId: { $in: groupIds } }).sort({ createdAt: -1 }).limit(150).lean()
      : [];

    const groups = groupDocuments.map((group) => ({
      id: String(group._id),
      name: group.name,
      ownerId: String(group.userId),
      eventDate: group.eventDate ? new Date(group.eventDate).toISOString() : null,
      eventLocation: group.eventLocation ?? '',
      eventNotes: group.eventNotes ?? '',
      status: group.status ?? 'ACTIVE',
      onHoldReason: group.onHoldReason ?? '',
      statusChangedAt: group.statusChangedAt ? new Date(group.statusChangedAt).toISOString() : null,
      completedAt: group.completedAt ? new Date(group.completedAt).toISOString() : null,
      closingMessage: group.closingMessage ?? '',
      isAdmin: String(group.userId) === String(user.id)
        || myMemberships.some((membership) => String(membership.groupId) === String(group._id) && membership.role === 'ADMIN'),
      memberCount: memberships.filter((membership) => String(membership.groupId) === String(group._id)).length,
      members: memberships
        .filter((membership) => String(membership.groupId) === String(group._id))
        .map((membership) => {
          const member = userById.get(String(membership.userId));
          return {
            id: String(membership.userId),
            name: member?.name ?? 'Group member',
            email: (String(group.userId) === String(user.id)
              || myMemberships.some((ownMembership) => String(ownMembership.groupId) === String(group._id) && ownMembership.role === 'ADMIN'))
              ? member?.email ?? '' : '',
            role: membership.role,
            isCreator: String(membership.userId) === String(group.userId),
            isCurrentUser: String(membership.userId) === String(user.id),
            joinedAt: membership.joinedAt ? new Date(membership.joinedAt).toISOString() : null,
          };
        }),
      invitations: invitations
        .filter((invitation) => String(invitation.groupId) === String(group._id))
        .map((invitation) => ({
          id: String(invitation._id),
          createdAt: new Date(invitation.createdAt).toISOString(),
          expiresAt: new Date(invitation.expiresAt).toISOString(),
          status: new Date(invitation.expiresAt).getTime() > Date.now() ? 'PENDING' : 'EXPIRED',
        })),
      pinyoEnabled: Boolean(group.pinyoEnabled),
      finalDestinationId: group.finalDestinationId ? String(group.finalDestinationId) : null,
      destinationCount: destinations.filter((destination) => String(destination.groupId) === String(group._id)).length,
      recentActivity: recentActivities
        .filter((activity) => String(activity.groupId) === String(group._id))
        .slice(0, 12)
        .map((activity) => ({
          id: String(activity._id),
          action: activity.action,
          createdAt: new Date(activity.createdAt).toISOString(),
          metadata: activity.metadata,
        })),
      people: personDocuments
        .filter((person) => String(person.groupId) === String(group._id))
        .map((person) => ({
          id: String(person._id),
          name: person.name,
          gender: person.gender,
          instagram: person.instagram,
          passion: person.passion,
          relationshipStatus: person.relationshipStatus,
          image: person.image,
          canEdit: String(person.userId) === String(user.id),
          linkedin: person.linkedin ?? '',
          contactEmail: person.contactEmail ?? '',
          emailConsent: Boolean(person.emailConsent),
          favoriteSongTitle: person.favoriteSongTitle ?? '',
          favoriteSongUrl: person.favoriteSongUrl ?? '',
          favoriteSongAudio: person.favoriteSongAudio ?? '',
          pinyoSound: person.pinyoSound ?? '',
        })),
    }));

    return NextResponse.json({ groups });
  } catch (error) {
    console.error('Could not load Get Together groups:', error);
    return NextResponse.json({ error: 'Could not load plan groups. Try again.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to create a plan group.' }, { status: 401 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 });
    }

    const input = validateGetTogetherGroup(body);
    if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });

    await connectToDatabase();
    const escapedName = input.value.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const duplicateGroup = await GetTogetherGroup.exists({
      userId: user.id,
      name: { $regex: `^${escapedName}$`, $options: 'i' },
    });
    if (duplicateGroup) {
      return NextResponse.json({ error: 'A plan group with this name already exists. Choose a different name.' }, { status: 409 });
    }

    let group: (GetTogetherGroupDoc & mongoose.Document) | null = null;
    const groupData = { userId: user.id, ...input.value };
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const createdGroup = new GetTogetherGroup(groupData);
        group = await createdGroup.save({ session });
        await GetTogetherMembership.create([{
          groupId: group._id,
          userId: user.id,
          role: 'ADMIN',
          state: 'ACTIVE',
          joinedAt: new Date(),
        }], { session });
      });
    } catch (error) {
      const transactionUnavailable = error instanceof Error
        && /transaction numbers are only allowed|replica set|mongos|transactions are not supported/i.test(error.message);
      if (!transactionUnavailable) throw error;
      const createdGroup = new GetTogetherGroup(groupData);
      group = await createdGroup.save();
      try {
        await GetTogetherMembership.create({
          groupId: group._id,
          userId: user.id,
          role: 'ADMIN',
          state: 'ACTIVE',
          joinedAt: new Date(),
        });
      } catch (membershipError) {
        await GetTogetherGroup.deleteOne({ _id: group._id });
        throw membershipError;
      }
    } finally {
      await session.endSession();
    }

    if (!group) throw new Error('Could not finish creating the group.');
    return NextResponse.json({
      group: {
        id: String(group._id),
        name: group.name,
        ownerId: String(user.id),
        eventDate: group.eventDate?.toISOString() ?? null,
        eventLocation: group.eventLocation,
        eventNotes: group.eventNotes,
        status: group.status,
        onHoldReason: group.onHoldReason,
        statusChangedAt: group.statusChangedAt?.toISOString() ?? null,
        completedAt: group.completedAt?.toISOString() ?? null,
        closingMessage: group.closingMessage,
        isAdmin: true,
        memberCount: 1,
        members: [{ id: String(user.id), name: user.name, email: user.email ?? '', role: 'ADMIN', isCreator: true, isCurrentUser: true, joinedAt: new Date().toISOString() }],
        invitations: [],
        pinyoEnabled: false,
        finalDestinationId: null,
        destinationCount: 0,
        recentActivity: [],
        people: [],
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Could not create Get Together group:', error);
    return NextResponse.json({ error: 'Could not create the plan group. Try again.' }, { status: 500 });
  }
}
