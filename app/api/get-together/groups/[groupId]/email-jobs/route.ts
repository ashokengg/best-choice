import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherEmailJob from '@/models/GetTogetherEmailJob';
import { isGetTogetherThankYouEmailConfigured, processGetTogetherThankYouEmails } from '@/lib/getTogetherThankYouEmail';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view email delivery.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can view email delivery.' }, { status: 403 });
    const jobs = await GetTogetherEmailJob.find({ groupId: access.group._id }).sort({ createdAt: 1 }).lean();
    return NextResponse.json({ configured: isGetTogetherThankYouEmailConfigured(), jobs: jobs.map((job) => ({
      id: String(job._id), email: job.recipientEmail, name: job.displayName, status: job.status,
      attemptCount: job.attemptCount, nextAttemptAt: new Date(job.nextAttemptAt).toISOString(),
      sentAt: job.sentAt ? new Date(job.sentAt).toISOString() : null, lastError: job.lastError,
    })) });
  } catch (error) {
    console.error('Could not load Get Together email jobs:', error);
    return NextResponse.json({ error: 'Could not load email delivery status. Try again.' }, { status: 500 });
  }
}

export async function POST(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to retry thank-you email delivery.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (!access.isAdmin) return NextResponse.json({ error: 'Only a group admin can retry email delivery.' }, { status: 403 });
    if (access.group.status !== 'COMPLETED') return NextResponse.json({ error: 'Complete the event before sending thank-you emails.' }, { status: 409 });
    if (!isGetTogetherThankYouEmailConfigured()) return NextResponse.json({ error: 'Email delivery is not configured. Set the SMTP_* variables and APP_URL.' }, { status: 503 });
    await GetTogetherEmailJob.updateMany({ groupId: access.group._id, status: 'FAILED' }, { $set: { status: 'PENDING', attemptCount: 0, nextAttemptAt: new Date(), lastError: '', lockedUntil: null } });
    const result = await processGetTogetherThankYouEmails(groupId);
    return NextResponse.json({ ...result });
  } catch (error) {
    console.error('Could not retry Get Together email delivery:', error);
    return NextResponse.json({ error: 'Could not retry email delivery. Try again.' }, { status: 500 });
  }
}
