import { createHash, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherInvitation from '@/models/GetTogetherInvitation';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view invitations.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can view invitations.' }, { status: 403 });

    const invitations = await GetTogetherInvitation.find({ groupId: access.group._id, acceptedAt: null, revokedAt: null })
      .sort({ createdAt: -1 })
      .lean();
    return NextResponse.json({
      invitations: invitations.map((invitation) => ({
        id: String(invitation._id),
        createdAt: new Date(invitation.createdAt).toISOString(),
        expiresAt: new Date(invitation.expiresAt).toISOString(),
        status: new Date(invitation.expiresAt).getTime() > Date.now() ? 'PENDING' : 'EXPIRED',
      })),
    });
  } catch (error) {
    console.error('Could not load Get Together invitations:', error);
    return NextResponse.json({ error: 'Could not load invitations. Try again.' }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to invite a group member.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can invite members.' }, { status: 403 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can accept new invitations.' }, { status: 409 });

    const token = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await GetTogetherInvitation.create({
      groupId: access.group._id,
      createdBy: user._id,
      tokenHash,
      expiresAt,
    });
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'INVITATION_CREATED', metadata: { invitationId: String(invitation._id), expiresAt: expiresAt.toISOString() } });

    return NextResponse.json({
      invitation: {
        id: String(invitation._id),
        createdAt: invitation.createdAt.toISOString(),
        expiresAt: expiresAt.toISOString(),
        status: 'PENDING',
      },
      invitePath: `/get-together/invite/${token}`,
    }, { status: 201 });
  } catch (error) {
    console.error('Could not create Get Together invitation:', error);
    return NextResponse.json({ error: 'Could not create an invitation. Try again.' }, { status: 500 });
  }
}
