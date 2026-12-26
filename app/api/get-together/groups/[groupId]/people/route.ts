import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import { validateGetTogetherPerson } from '@/lib/getTogetherValidation';
import GetTogetherPerson from '@/models/GetTogetherPerson';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to add a person to a plan group.' }, { status: 401 });

    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 });
    }

    const input = validateGetTogetherPerson(body);
    if ('error' in input) return NextResponse.json({ error: input.error }, { status: 400 });

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can add people.' }, { status: 409 });

    const person = await GetTogetherPerson.create({ userId: user.id, groupId: access.group._id, ...input.value });
    return NextResponse.json({
      person: {
        id: String(person._id),
        name: person.name,
        gender: person.gender,
        instagram: person.instagram,
        passion: person.passion,
        relationshipStatus: person.relationshipStatus,
        image: person.image,
        canEdit: true,
        linkedin: person.linkedin,
        contactEmail: person.contactEmail,
        emailConsent: person.emailConsent,
        favoriteSongTitle: person.favoriteSongTitle,
        favoriteSongUrl: person.favoriteSongUrl,
        favoriteSongAudio: person.favoriteSongAudio,
        pinyoSound: person.pinyoSound,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Could not add Get Together person:', error);
    return NextResponse.json({ error: 'Could not save this person. Try again.' }, { status: 500 });
  }
}
