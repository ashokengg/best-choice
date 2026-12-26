import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherDestination from '@/models/GetTogetherDestination';
import GetTogetherDestinationComment from '@/models/GetTogetherDestinationComment';
import User from '@/models/User';
import GetTogetherActivity from '@/models/GetTogetherActivity';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string; destinationId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to view destination comments.' }, { status: 401 });
    const { groupId, destinationId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId) || !/^[a-f\d]{24}$/i.test(destinationId)) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    const destination = await GetTogetherDestination.exists({ _id: destinationId, groupId: access.group._id });
    if (!destination) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    const comments = await GetTogetherDestinationComment.find({ groupId: access.group._id, destinationId }).sort({ createdAt: 1 }).lean();
    const authorIds = [...new Set(comments.map((comment) => String(comment.authorId)))];
    const authors = await User.find({ _id: { $in: authorIds } }).select('name').lean();
    const nameById = new Map(authors.map((author) => [String(author._id), author.name]));
    return NextResponse.json({ comments: comments.map((comment) => ({
      id: String(comment._id), text: comment.text, authorId: String(comment.authorId),
      authorName: nameById.get(String(comment.authorId)) ?? 'Group member', createdAt: new Date(comment.createdAt).toISOString(),
    })) });
  } catch (error) {
    console.error('Could not load destination comments:', error);
    return NextResponse.json({ error: 'Could not load comments. Try again.' }, { status: 500 });
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to comment on a destination.' }, { status: 401 });
    const { groupId, destinationId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId) || !/^[a-f\d]{24}$/i.test(destinationId)) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
    const text = body && typeof body === 'object' && typeof (body as Record<string, unknown>).text === 'string'
      ? ((body as Record<string, string>).text).trim() : '';
    if (!text || text.length > 500) return NextResponse.json({ error: 'Comment is required and must be 500 characters or fewer.' }, { status: 400 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    if (access.group.status !== 'ACTIVE') return NextResponse.json({ error: 'Only Active groups can add destination comments.' }, { status: 409 });
    const destination = await GetTogetherDestination.exists({ _id: destinationId, groupId: access.group._id });
    if (!destination) return NextResponse.json({ error: 'Destination not found.' }, { status: 404 });
    const comment = await GetTogetherDestinationComment.create({ groupId: access.group._id, destinationId, authorId: user._id, text });
    await GetTogetherActivity.create({ groupId: access.group._id, actorId: user._id, action: 'DESTINATION_COMMENTED', metadata: { destinationId, commentId: String(comment._id) } });
    return NextResponse.json({ comment: {
      id: String(comment._id), text: comment.text, authorId: String(user.id),
      authorName: user.name, createdAt: comment.createdAt.toISOString(),
    } }, { status: 201 });
  } catch (error) {
    console.error('Could not add destination comment:', error);
    return NextResponse.json({ error: 'Could not save this comment. Try again.' }, { status: 500 });
  }
}
