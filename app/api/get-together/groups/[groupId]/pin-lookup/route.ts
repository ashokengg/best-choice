import { NextResponse } from 'next/server';
import { connectToDatabase } from '@/lib/mongodb';
import { getAuthenticatedUser } from '@/lib/auth';
import { getGetTogetherGroupAccess } from '@/lib/getTogetherAccess';
import GetTogetherPinLookupCache from '@/models/GetTogetherPinLookupCache';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ groupId: string }> };
type Place = { name: string; address: string };

function validProviderUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || (process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname));
  } catch { return false; }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: 'Sign in to look up places by PIN code.' }, { status: 401 });
    const { groupId } = await context.params;
    if (!/^[a-f\d]{24}$/i.test(groupId)) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 }); }
    const pinCode = body && typeof body === 'object' && typeof (body as Record<string, unknown>).pinCode === 'string'
      ? (body as Record<string, string>).pinCode.trim() : '';
    if (!/^[1-9]\d{5}$/.test(pinCode)) return NextResponse.json({ error: 'Enter a valid six-digit Indian PIN code.' }, { status: 400 });
    await connectToDatabase();
    const access = await getGetTogetherGroupAccess(groupId, user.id);
    if (!access) return NextResponse.json({ error: 'Plan group not found.' }, { status: 404 });
    if (access.group.status === 'COMPLETED') return NextResponse.json({ error: 'Completed group tools are read-only.' }, { status: 409 });
    const cached = await GetTogetherPinLookupCache.findOne({ pinCode, expiresAt: { $gt: new Date() } }).lean();
    if (cached) return NextResponse.json({ result: { pinCode, summary: cached.summary, places: cached.places, sourceLabel: cached.sourceLabel, cached: true, accuracyNote: 'AI-generated planning suggestions. Confirm the address and opening details before travelling.' } });

    const providerUrl = process.env.GET_TOGETHER_PIN_LOOKUP_URL?.trim() ?? '';
    const providerKey = process.env.GET_TOGETHER_PIN_LOOKUP_KEY?.trim() ?? '';
    if (!providerUrl || !validProviderUrl(providerUrl)) {
      return NextResponse.json({ error: 'PIN-code place discovery is not configured. Set GET_TOGETHER_PIN_LOOKUP_URL to the server-side provider endpoint.' }, { status: 503 });
    }
    const url = new URL(providerUrl);
    url.searchParams.set('pinCode', pinCode);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    let providerResponse: Response;
    try {
      providerResponse = await fetch(url, {
        headers: { Accept: 'application/json', ...(providerKey ? { Authorization: `Bearer ${providerKey}` } : {}) },
        cache: 'no-store', signal: controller.signal,
      });
    } finally { clearTimeout(timeout); }
    if (!providerResponse.ok) return NextResponse.json({ error: 'The place discovery provider is temporarily unavailable.' }, { status: 502 });
    const providerData: unknown = await providerResponse.json().catch(() => null);
    if (!providerData || typeof providerData !== 'object' || Array.isArray(providerData)) return NextResponse.json({ error: 'The place provider returned an unsupported response.' }, { status: 502 });
    const raw = providerData as Record<string, unknown>;
    const summary = typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 1000) : '';
    const sourceLabel = typeof raw.sourceLabel === 'string' ? raw.sourceLabel.trim().slice(0, 120) : 'Configured place discovery service';
    const places: Place[] = Array.isArray(raw.places) ? raw.places.slice(0, 12).flatMap((candidate) => {
      if (!candidate || typeof candidate !== 'object') return [];
      const place = candidate as Record<string, unknown>;
      const name = typeof place.name === 'string' ? place.name.trim().slice(0, 120) : '';
      const address = typeof place.address === 'string' ? place.address.trim().slice(0, 300) : '';
      return name && address ? [{ name, address }] : [];
    }) : [];
    if (!summary && !places.length) return NextResponse.json({ error: 'The provider returned no usable destination details.' }, { status: 502 });
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const cachedResult = await GetTogetherPinLookupCache.findOneAndUpdate(
      { pinCode }, { $set: { pinCode, summary, places, sourceLabel, expiresAt } }, { upsert: true, new: true, runValidators: true },
    ).lean();
    return NextResponse.json({ result: {
      pinCode, summary: cachedResult?.summary ?? summary, places: cachedResult?.places ?? places,
      sourceLabel: cachedResult?.sourceLabel ?? sourceLabel, cached: false,
      accuracyNote: 'AI-generated planning suggestions. Confirm the address and opening details before travelling.',
    } });
  } catch (error) {
    console.error('Could not look up Get Together PIN code:', error);
    return NextResponse.json({ error: 'Could not look up this PIN code. Try again.' }, { status: 500 });
  }
}
