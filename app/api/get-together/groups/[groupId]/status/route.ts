import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ groupId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to change group status.' }, { status: 401 });

    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 });
    }

    const input = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
    const nextStatus = input.status;
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    if (nextStatus !== 'ACTIVE' && nextStatus !== 'ON_HOLD') {
      return NextResponse.json({ error: 'Choose Active or On Hold.' }, { status: 400 });
    }
    if (reason.length > 250) return NextResponse.json({ error: 'The on-hold reason must be 250 characters or fewer.' }, { status: 400 });

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can change its status.' }, { status: 403 });
    const currentStatus = access.group.status ?? 'ACTIVE';
    if (currentStatus === 'COMPLETED') return NextResponse.json({ error: 'Completed events cannot be reopened.' }, { status: 409 });
    if (currentStatus === nextStatus) return NextResponse.json({ error: `This group is already ${nextStatus === 'ACTIVE' ? 'Active' : 'On Hold'}.` }, { status: 409 });
    if (nextStatus === 'ACTIVE' && currentStatus !== 'ON_HOLD') {
      return NextResponse.json({ error: 'Only an On Hold group can be reactivated.' }, { status: 409 });
    }
    if (nextStatus === 'ON_HOLD' && currentStatus !== 'ACTIVE') {
      return NextResponse.json({ error: 'Only an Active group can be placed On Hold.' }, { status: 409 });
    }

    const changedAt = new Date();
    access.group.status = nextStatus;
    access.group.onHoldReason = nextStatus === 'ON_HOLD' ? reason : '';
    access.group.statusChangedAt = changedAt;
    access.group.statusChangedBy = user._id;
    access.group.statusHistory.push({ fromStatus: currentStatus, toStatus: nextStatus, reason, changedBy: user._id, changedAt });
    await access.group.save();
    await GetTogetherActivity.create({
      groupId: access.group._id,
      actorId: user._id,
      action: 'GROUP_STATUS_CHANGED',
      metadata: { fromStatus: currentStatus, toStatus: nextStatus, reason },
    });

    return NextResponse.json({ status: nextStatus, onHoldReason: access.group.onHoldReason, statusChangedAt: changedAt.toISOString() });
  } catch (error) {
    console.error('Could not change Get Together group status:', error);
    return NextResponse.json({ error: 'Could not change the group status. Try again.' }, { status: 500 });
  }
}
