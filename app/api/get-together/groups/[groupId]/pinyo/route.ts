import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherMembership from '@/models/GetTogetherMembership';
import GetTogetherPerson from '@/models/GetTogetherPerson';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to update PINYO mode.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
    const enabled = body && typeof body === 'object' && (body as Record<string, unknown>).enabled;
    if (typeof enabled !== 'boolean') return NextResponse.json({ error: 'Choose whether PINYO mode is enabled.' }, { status: 400 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can update PINYO mode.' }, { status: 403 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'PINYO mode is available for Active groups.' }, { status: 409 });
    const memberCount = await GetTogetherMembership.countDocuments({ groupId: access.group._id, state: 'ACTIVE' });
    if (enabled && memberCount < 10) return NextResponse.json({ error: 'PINYO mode requires at least 10 group members.' }, { status: 409 });
    if (enabled) {
      const hasSound = await GetTogetherPerson.exists({ groupId: access.group._id, pinyoSound: { $ne: '' } });
      if (!hasSound) return NextResponse.json({ error: 'Add at least one member sound clip before enabling PINYO mode.' }, { status: 409 });
    }
    access.group.pinyoEnabled = enabled;
    await access.group.save();
    return NextResponse.json({ enabled, memberCount });
  } catch (error) {
    console.error('Could not update PINYO mode:', error);
    return NextResponse.json({ error: 'Could not update PINYO mode. Try again.' }, { status: 500 });
  }
}
