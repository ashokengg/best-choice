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
    if (!user) return NextResponse.json({ error: 'Sign in to add people to a plan group.' }, { status: 401 });

    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Send a valid Excel import request.' }, { status: 400 });
    }

    if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray((body as Record<string, unknown>).people)) {
      return NextResponse.json({ error: 'Choose people from a valid Excel sheet.' }, { status: 400 });
    }
    const submittedPeople = (body as { people: unknown[] }).people;
    if (submittedPeople.length < 1 || submittedPeople.length > 100) {
      return NextResponse.json({ error: 'Upload between 1 and 100 valid people at a time.' }, { status: 400 });
    }

    const inputs = submittedPeople.map((person, index) => {
      const input = validateGetTogetherPerson({
        ...(person && typeof person === 'object' && !Array.isArray(person) ? person : {}),
        image: '',
        favoriteSongAudio: '',
        pinyoSound: '',
      });
      return 'error' in input ? { error: `Row ${index + 2}: ${input.error}` } : { value: input.value };
    });
    const invalidRow = inputs.find((input) => 'error' in input);
    if (invalidRow && 'error' in invalidRow) return NextResponse.json({ error: invalidRow.error }, { status: 400 });

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can add people.' }, { status: 409 });

    const documents = inputs.map((input) => ({
      userId: user._id,
      groupId: access.group._id,
      ...('value' in input ? input.value : {}),
    }));
    const people = await GetTogetherPerson.insertMany(documents, { ordered: true });
    return NextResponse.json({
      people: people.map((person) => ({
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
      })),
    }, { status: 201 });
  } catch (error) {
    console.error('Could not bulk add Get Together people:', error);
    return NextResponse.json({ error: 'Could not add these people. Try again.' }, { status: 500 });
  }
}
