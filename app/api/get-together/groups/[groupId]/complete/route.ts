import { after, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherGroup from '@/models/GetTogetherGroup';
import GetTogetherActivity from '@/models/GetTogetherActivity';
import GetTogetherMemory from '@/models/GetTogetherMemory';
import type { GetTogetherMemoryDoc } from '@/models/GetTogetherMemory';
import GetTogetherPerson from '@/models/GetTogetherPerson';
import { processGetTogetherThankYouEmails, queueGetTogetherThankYouEmails } from '@/lib/getTogetherThankYouEmail';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to complete this event.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    let body: unknown = {};
    try { body = await request.json(); } catch { body = {}; }
    const closingMessage = body && typeof body === 'object' && !Array.isArray(body) && typeof (body as Record<string, unknown>).closingMessage === 'string'
      ? ((body as Record<string, string>).closingMessage).trim() : '';
    if (closingMessage.length > 1000) return NextResponse.json({ error: 'Closing message must be 1000 characters or fewer.' }, { status: 400 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can complete this event.' }, { status: 403 });
    if (access.group.status === 'COMPLETED' && access.group.memoryId) {
      try {
        const optedInPeople = await GetTogetherPerson.find({ groupId: access.group._id, emailConsent: true, contactEmail: { $ne: '' } }).select('_id name contactEmail emailConsent').lean();
        await queueGetTogetherThankYouEmails({ groupId, groupName: access.group.name, closingMessage: access.group.closingMessage ?? '', memoryUrl: `/get-together/memories/${groupId}`, people: optedInPeople });
        after(async () => { await processGetTogetherThankYouEmails(groupId); });
      } catch (queueError) { console.error('Could not ensure Get Together thank-you email jobs:', queueError); }
      return NextResponse.json({ completed: true, memoryId: String(access.group.memoryId), memoryUrl: `/get-together/memories/${groupId}` });
    }
    const people = await GetTogetherPerson.find({ groupId: access.group._id }).sort({ createdAt: 1 }).lean();
    const snapshots = people.map((person, sequence) => ({
      personId: person._id, displayName: person.name, description: person.passion,
      photoPersonId: person._id, favoriteSongTitle: person.favoriteSongTitle ?? '', sequence,
    }));
    const endingSongPerson = people.find((person) => Boolean(person.favoriteSongAudio || person.pinyoSound));
    let memory: GetTogetherMemoryDoc & mongoose.Document;
    try {
      memory = await GetTogetherMemory.create({
        groupId: access.group._id, createdBy: user._id, title: access.group.name,
        closingMessage, memberSnapshots: snapshots, endingSongPersonId: endingSongPerson?._id ?? null,
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 11000) {
        const existing = await GetTogetherGroup.findById(access.group._id).select('memoryId status');
        if (existing?.status === 'COMPLETED' && existing.memoryId) {
          return NextResponse.json({ completed: true, memoryId: String(existing.memoryId), memoryUrl: `/get-together/memories/${groupId}` });
        }
        return NextResponse.json({ error: 'This event is already being completed. Refresh in a moment.' }, { status: 409 });
      }
      throw error;
    }
    const completedAt = new Date();
    const fromStatus = access.group.status ?? 'ACTIVE';
    const updated = await GetTogetherGroup.findOneAndUpdate(
      { _id: access.group._id, status: { $ne: 'COMPLETED' } },
      {
        $set: { status: 'COMPLETED', completedAt, completedBy: user._id, closingMessage, memoryId: memory._id, statusChangedAt: completedAt, statusChangedBy: user._id },
        $push: { statusHistory: { fromStatus, toStatus: 'COMPLETED', reason: closingMessage, changedBy: user._id, changedAt: completedAt } },
      },
      { new: true, runValidators: true },
    );
    if (!updated) {
      await GetTogetherMemory.deleteOne({ _id: memory._id });
      const existing = await GetTogetherGroup.findById(access.group._id).select('memoryId status');
      if (existing?.status === 'COMPLETED' && existing.memoryId) {
        return NextResponse.json({ completed: true, memoryId: String(existing.memoryId), memoryUrl: `/get-together/memories/${groupId}` });
      }
      return NextResponse.json({ error: 'This event changed while it was being completed. Refresh and try again.' }, { status: 409 });
    }
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'GROUP_COMPLETED', metadata: { memoryId: String(memory._id) } });
    try {
      const optedInPeople = await GetTogetherPerson.find({ groupId: access.group._id, emailConsent: true, contactEmail: { $ne: '' } }).select('_id name contactEmail emailConsent').lean();
      await queueGetTogetherThankYouEmails({ groupId, groupName: access.group.name, closingMessage, memoryUrl: `/get-together/memories/${groupId}`, people: optedInPeople });
      after(async () => { await processGetTogetherThankYouEmails(groupId); });
    } catch (queueError) { console.error('Could not queue Get Together thank-you emails:', queueError); }
    return NextResponse.json({ completed: true, memoryId: String(memory._id), memoryUrl: `/get-together/memories/${groupId}` });
  } catch (error) {
    console.error('Could not complete Get Together event:', error);
    return NextResponse.json({ error: 'Could not complete this event. Try again.' }, { status: 500 });
  }
}
