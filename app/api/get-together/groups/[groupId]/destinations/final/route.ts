import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherActivity from '@/models/GetTogetherActivity';
import GetTogetherDestination from '@/models/GetTogetherDestination';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to choose the final destination.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
    const input = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
    const destinationId = typeof input.destinationId === 'string' ? input.destinationId : '';
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    if (!/^[a-f\d]{24}$/i.test(destinationId)) return NextResponse.json({ error: 'Choose a suggested destination.' }, { status: 400 });
    if (reason.length > 250) return NextResponse.json({ error: 'The decision note must be 250 characters or fewer.' }, { status: 400 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can choose the final destination.' }, { status: 403 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can change their final destination.' }, { status: 409 });
    const destination = await GetTogetherDestination.findOne({ _id: destinationId, groupId: access.group._id }).lean();
    if (!destination) return NextResponse.json({ error: 'Destination not found in this group.' }, { status: 404 });
    const previousDestinationObjectId = access.group.finalDestinationId ?? null;
    const previousDestinationId = previousDestinationObjectId ? String(previousDestinationObjectId) : null;
    if (previousDestinationId === destinationId) return NextResponse.json({ destinationId, unchanged: true });
    if (previousDestinationId && !reason) return NextResponse.json({ error: 'Add a short reason when changing the final destination.' }, { status: 400 });
    access.group.finalDestinationId = destination._id;
    access.group.finalDestinationHistory.push({ previousDestinationId: previousDestinationObjectId, destinationId: destination._id, reason, changedBy: user._id, changedAt: new Date() });
    await access.group.save();
    await GetTogetherActivity.create({
      groupId: access.group._id, actorId: user._id,
      action: previousDestinationId ? 'DESTINATION_CHANGED' : 'DESTINATION_FINALIZED',
      metadata: { destinationId, previousDestinationId, reason, name: destination.name, address: destination.address },
    });
    return NextResponse.json({ destinationId, name: destination.name, address: destination.address, reason });
  } catch (error) {
    console.error('Could not choose final destination:', error);
    return NextResponse.json({ error: 'Could not update the final destination. Try again.' }, { status: 500 });
  }
}
