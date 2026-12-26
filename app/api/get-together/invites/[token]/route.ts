import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import GetTogetherGroup from '@/models/GetTogetherGroup';
import GetTogetherInvitation from '@/models/GetTogetherInvitation';
import GetTogetherMembership from '@/models/GetTogetherMembership';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ token: string }> };

function hashInviteToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function validToken(token: string) {
  return /^[A-Za-z0-9_-]{43}$/.test(token);
}

async function findValidInvitation(token: string) {
  if (!validToken(token)) return null;
  const invitation = await GetTogetherInvitation.findOne({
    tokenHash: hashInviteToken(token),
    expiresAt: { $gt: new Date() },
    acceptedAt: null,
    revokedAt: null,
  });
  if (!invitation) return null;
  const group = await GetTogetherGroup.findById(invitation.groupId).select('name status eventDate eventLocation');
  if (!group || group.status === 'COMPLETED') return null;
  return { invitation, group };
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { token } = await context.params;
    await connectToDatabase();
    const found = await findValidInvitation(token);
    if (!found) return NextResponse.json({ error: 'This invitation is expired, revoked, or already used.' }, { status: 410 });

    const user = await getAuthenticatedUser();
    const alreadyMember = user
      ? Boolean(await GetTogetherMembership.exists({ groupId: found.group._id, userId: user.id, state: 'ACTIVE' }))
      : false;
    return NextResponse.json({
      group: {
        id: String(found.group._id),
        name: found.group.name,
        status: found.group.status ?? 'ACTIVE',
        eventDate: found.group.eventDate ? new Date(found.group.eventDate).toISOString() : null,
        eventLocation: found.group.eventLocation ?? '',
      },
      alreadyMember,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Could not load Get Together invitation:', error);
    return NextResponse.json({ error: 'Could not load this invitation. Try again.' }, { status: 500 });
  }
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to join this plan group.' }, { status: 401 });
    const { token } = await context.params;
    await connectToDatabase();
    const found = await findValidInvitation(token);
    if (!found) return NextResponse.json({ error: 'This invitation is expired, revoked, or already used.' }, { status: 410 });

    const existingMembership = await GetTogetherMembership.exists({ groupId: found.group._id, userId: user.id, state: 'ACTIVE' });
    if (existingMembership) return NextResponse.json({ error: 'You are already a member of this group.' }, { status: 409 });

    const joinedAt = new Date();
    try {
      await GetTogetherMembership.create({
        groupId: found.group._id,
        userId: user.id,
        role: 'MEMBER',
        state: 'ACTIVE',
        invitedBy: found.invitation.createdBy,
        joinedAt,
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
        return NextResponse.json({ error: 'You are already a member of this group.' }, { status: 409 });
      }
      throw error;
    }

    const accepted = await GetTogetherInvitation.findOneAndUpdate(
      {
        _id: found.invitation._id,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { $gt: joinedAt },
      },
      { $set: { acceptedAt: joinedAt, acceptedByUserId: user._id } },
      { new: true },
    );
    if (!accepted) {
      await GetTogetherMembership.deleteOne({ groupId: found.group._id, userId: user.id });
      return NextResponse.json({ error: 'This invitation was used or revoked before you could join.' }, { status: 409 });
    }
    await GetTogetherActivity.create({ groupId: found.group._id, actorId: user._id, action: 'MEMBER_JOINED', metadata: { memberId: String(user.id) } });

    return NextResponse.json({ joined: true, groupId: String(found.group._id), groupName: found.group.name });
  } catch (error) {
    console.error('Could not accept Get Together invitation:', error);
    return NextResponse.json({ error: 'Could not join this plan group. Try again.' }, { status: 500 });
  }
}
