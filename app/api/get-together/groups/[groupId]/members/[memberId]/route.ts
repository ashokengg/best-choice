import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherMembership from '@/models/GetTogetherMembership';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string; memberId: string }> };
function validIds(groupId: string, memberId: string) { return /^[a-f\d]{24}$/i.test(groupId) && /^[a-f\d]{24}$/i.test(memberId); }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to manage group membership.' }, { status: 401 });
    const { groupId, memberId } = await context.params;
    if (!validIds(groupId, memberId)) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
    const role = body && typeof body === 'object' ? (body as Record<string, unknown>).role : null;
    if (role !== 'ADMIN' && role !== 'MEMBER') return NextResponse.json({ error: 'Choose Admin or Member.' }, { status: 400 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can change roles.' }, { status: 403 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Membership roles can only change while the group is Active.' }, { status: 409 });
    if (String(access.group.userId) === memberId) return NextResponse.json({ error: 'The group creator must remain an admin.' }, { status: 409 });
    const currentMembership = await GetTogetherMembership.findOne({ groupId: access.group._id, userId: memberId, state: 'ACTIVE' }).select('role');
    if (!currentMembership) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    const membership = await GetTogetherMembership.findOneAndUpdate(
      { groupId: access.group._id, userId: memberId, state: 'ACTIVE' }, { $set: { role } }, { new: true, runValidators: true },
    );
    if (!membership) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'MEMBER_ROLE_CHANGED', metadata: { memberId, fromRole: currentMembership.role, toRole: role } });
    return NextResponse.json({ memberId, role: membership.role });
  } catch (error) {
    console.error('Could not update Get Together member role:', error);
    return NextResponse.json({ error: 'Could not update this member. Try again.' }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to manage group membership.' }, { status: 401 });
    const { groupId, memberId } = await context.params;
    if (!validIds(groupId, memberId)) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Membership can only change while the group is Active.' }, { status: 409 });
    const isLeavingOwnGroup = String(user.id) === memberId;
    if (!access.isAdmin && !isLeavingOwnGroup) return NextResponse.json({ error: 'Only a group admin can remove another member.' }, { status: 403 });
    if (String(access.group.userId) === memberId) return NextResponse.json({ error: 'The group creator cannot leave or be removed.' }, { status: 409 });
    const membership = await GetTogetherMembership.findOne({ groupId: access.group._id, userId: memberId, state: 'ACTIVE' });
    if (!membership) return NextResponse.json({ error: 'Group member not found.' }, { status: 404 });
    if (membership.role === 'ADMIN') {
      const otherAdmins = await GetTogetherMembership.countDocuments({ groupId: access.group._id, state: 'ACTIVE', role: 'ADMIN', userId: { $ne: memberId } });
      if (!otherAdmins) return NextResponse.json({ error: 'Promote another member before removing the last admin.' }, { status: 409 });
    }
    await membership.deleteOne();
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'MEMBER_REMOVED', metadata: { memberId, selfLeave: isLeavingOwnGroup } });
    return NextResponse.json({ removed: true, memberId });
  } catch (error) {
    console.error('Could not remove Get Together member:', error);
    return NextResponse.json({ error: 'Could not update group membership. Try again.' }, { status: 500 });
  }
}
