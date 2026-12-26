import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherMemory from '@/models/GetTogetherMemory';
import GetTogetherPerson from '@/models/GetTogetherPerson';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view this group memory.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Memory not found.' }, { status: 404 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Memory not found.' }, { status: 404 });
    if (access.group.status !== 'COMPLETED' || !access.group.memoryId) return NextResponse.json({ error: 'This group has no completed memory yet.' }, { status: 404 });
    const memory = await GetTogetherMemory.findById(access.group.memoryId).lean();
    if (!memory || String(memory.groupId) !== String(access.group._id)) return NextResponse.json({ error: 'Memory not found.' }, { status: 404 });
    const frozenPersonIds = memory.memberSnapshots.map((member) => member.personId);
    const frozenPeople = await GetTogetherPerson.find({ _id: { $in: frozenPersonIds }, groupId: access.group._id }).select('_id image favoriteSongAudio pinyoSound').lean();
    const profileByPersonId = new Map(frozenPeople.map((person) => [String(person._id), person]));
    return NextResponse.json({ memory: {
      id: String(memory._id), groupId: String(memory.groupId), title: memory.title,
      closingMessage: memory.closingMessage,
      members: memory.memberSnapshots.map((member) => ({
        id: String(member.personId), name: member.displayName, description: member.description,
        image: profileByPersonId.get(String(member.photoPersonId))?.image ?? '', favoriteSongTitle: member.favoriteSongTitle,
        favoriteSongAudio: profileByPersonId.get(String(member.personId))?.favoriteSongAudio || profileByPersonId.get(String(member.personId))?.pinyoSound || member.favoriteSongAudio,
        sequence: member.sequence,
      })),
      endingSongPersonId: memory.endingSongPersonId ? String(memory.endingSongPersonId) : null,
      createdAt: new Date(memory.createdAt).toISOString(), version: memory.version,
    } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    console.error('Could not load Get Together memory:', error);
    return NextResponse.json({ error: 'Could not load this group memory. Try again.' }, { status: 500 });
  }
}
