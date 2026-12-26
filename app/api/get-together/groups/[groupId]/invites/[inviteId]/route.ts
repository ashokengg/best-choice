import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherInvitation from '@/models/GetTogetherInvitation';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ groupId: string; inviteId: string }> };

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to revoke an invitation.' }, { status: 401 });
    const { groupId, inviteId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId) || !/^[a-f\d]{24}$/i.test(inviteId)) {
      return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
    }

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Invitation not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can revoke invitations.' }, { status: 403 });

    const invitation = await GetTogetherInvitation.findOneAndUpdate(
      { _id: inviteId, groupId: access.group._id, acceptedAt: null, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { new: true },
    );
    if (!invitation) return NextResponse.json({ error: 'This invitation is no longer available.' }, { status: 404 });
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'INVITATION_REVOKED', metadata: { invitationId: String(invitation._id) } });
    return NextResponse.json({ revoked: true });
  } catch (error) {
    console.error('Could not revoke Get Together invitation:', error);
    return NextResponse.json({ error: 'Could not revoke the invitation. Try again.' }, { status: 500 });
  }
}
