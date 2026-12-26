import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import { validateGetTogetherPerson } from '@/lib/getTogetherValidation';
import GetTogetherDeletion from '@/models/GetTogetherDeletion';
import GetTogetherPerson from '@/models/GetTogetherPerson';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ groupId: string; personId: string }> };

function areValidIds(groupId: string, personId: string) {
  return /^[a-f\d]{24}$/i.test(groupId) && /^[a-f\d]{24}$/i.test(personId);
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to update a person profile.' }, { status: 401 });

    const { groupId, personId } = await context.params;
    if (!areValidIds(groupId, personId)) return NextResponse.json({ error: 'Person profile not found.' }, { status: 404 });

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
    if (!access) return NextResponse.json({ error: 'Person profile not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can update profiles.' }, { status: 409 });

    const person = await GetTogetherPerson.findOneAndUpdate(
      { _id: personId, groupId: access.group._id, userId: user.id },
      { $set: input.value },
      { new: true, runValidators: true },
    ).lean();
    if (!person) return NextResponse.json({ error: 'Person profile not found.' }, { status: 404 });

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
        linkedin: person.linkedin ?? '',
        contactEmail: person.contactEmail ?? '',
        emailConsent: Boolean(person.emailConsent),
        favoriteSongTitle: person.favoriteSongTitle ?? '',
        favoriteSongUrl: person.favoriteSongUrl ?? '',
        favoriteSongAudio: person.favoriteSongAudio ?? '',
        pinyoSound: person.pinyoSound ?? '',
      },
    });
  } catch (error) {
    console.error('Could not update Get Together person:', error);
    return NextResponse.json({ error: 'Could not update this person. Try again.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to delete a person profile.' }, { status: 401 });

    const { groupId, personId } = await context.params;
    if (!areValidIds(groupId, personId)) return NextResponse.json({ error: 'Person profile not found.' }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: 'Enter a reason for deleting this person.' }, { status: 400 });
    }
    const reason = body && typeof body === 'object' && !Array.isArray(body)
      && typeof (body as Record<string, unknown>).reason === 'string'
      ? (body as Record<string, string>).reason.trim()
      : '';
    if (!reason || reason.length > 250) {
      return NextResponse.json({ error: 'A deletion reason of 1 to 250 characters is required.' }, { status: 400 });
    }

    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Person profile not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can delete profiles.' }, { status: 409 });
    const person = await GetTogetherPerson.findOne({ _id: personId, groupId: access.group._id, userId: user.id });
    if (!person) return NextResponse.json({ error: 'Person profile not found.' }, { status: 404 });

    await GetTogetherDeletion.create({
      userId: user.id,
      groupId: access.group._id,
      personId: person._id,
      personName: person.name,
      reason,
    });
    await person.deleteOne();

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Could not delete Get Together person:', error);
    return NextResponse.json({ error: 'Could not delete this person. Try again.' }, { status: 500 });
  }
}
