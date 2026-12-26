import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherDestination from '@/models/GetTogetherDestination';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view group destinations.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    const destinations = await GetTogetherDestination.find({ groupId: access.group._id }).sort({ createdAt: 1 }).lean();
    return NextResponse.json({ destinations: destinations.map((destination) => ({
      id: String(destination._id), name: destination.name, address: destination.address,
      latitude: destination.latitude, longitude: destination.longitude, notes: destination.notes,
      suggestedBy: String(destination.suggestedBy), createdAt: new Date(destination.createdAt).toISOString(),
    })) });
  } catch (error) {
    console.error('Could not load Get Together destinations:', error);
    return NextResponse.json({ error: 'Could not load destination suggestions. Try again.' }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to suggest a destination.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
    const input = body && typeof body === 'object' && !Array.isArray(body) ? body as Record<string, unknown> : {};
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const address = typeof input.address === 'string' ? input.address.trim() : '';
    const notes = typeof input.notes === 'string' ? input.notes.trim() : '';
    const latitude = input.latitude === undefined || input.latitude === null || input.latitude === '' ? null : Number(input.latitude);
    const longitude = input.longitude === undefined || input.longitude === null || input.longitude === '' ? null : Number(input.longitude);
    if (!name || name.length > 120) return NextResponse.json({ error: 'Destination name is required and must be 120 characters or fewer.' }, { status: 400 });
    if (!address || address.length > 400) return NextResponse.json({ error: 'Enter a destination address of 400 characters or fewer.' }, { status: 400 });
    if (notes.length > 500) return NextResponse.json({ error: 'Notes must be 500 characters or fewer.' }, { status: 400 });
    if ((latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) || (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      return NextResponse.json({ error: 'Enter valid map coordinates.' }, { status: 400 });
    }
    if ((latitude === null) !== (longitude === null)) return NextResponse.json({ error: 'Enter both map coordinates or leave both blank.' }, { status: 400 });

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can accept destination suggestions.' }, { status: 409 });
    const destination = await GetTogetherDestination.create({ groupId: access.group._id, suggestedBy: user._id, name, address, notes, latitude, longitude });
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'DESTINATION_SUGGESTED', metadata: { destinationId: String(destination._id), name: destination.name, address: destination.address } });
    return NextResponse.json({ destination: {
      id: String(destination._id), name: destination.name, address: destination.address,
      latitude: destination.latitude, longitude: destination.longitude, notes: destination.notes,
      suggestedBy: String(destination.suggestedBy), createdAt: destination.createdAt.toISOString(),
    } }, { status: 201 });
  } catch (error) {
    console.error('Could not add Get Together destination:', error);
    return NextResponse.json({ error: 'Could not save this destination. Try again.' }, { status: 500 });
  }
}
