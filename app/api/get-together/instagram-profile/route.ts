import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/auth';

export const runtime = 'nodejs';

const ALLOWED_IMAGE_HOSTS = ['cdninstagram.com', 'fbcdn.net'];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

function isAllowedImageHost(hostname: string) {
  return ALLOWED_IMAGE_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: 'Sign in to load Instagram profile photos.' }, { status: 401 });

  const username = new URL(request.url).searchParams.get('username')?.trim().replace(/^@/, '') ?? '';
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(username)) {
    return NextResponse.json({ error: 'Enter a valid Instagram username.' }, { status: 400 });
  }

  const accountId = process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID;
  const accessToken = process.env.INSTAGRAM_ACCESS_TOKEN;
  const graphVersion = process.env.INSTAGRAM_GRAPH_API_VERSION || 'v27.0';
  if (!accountId || !accessToken) {
    return NextResponse.json({ error: 'Instagram profile lookup is not configured.' }, { status: 503 });
  }
  if (!/^\d+$/.test(accountId) || !/^v\d+\.\d+$/.test(graphVersion)) {
    return NextResponse.json({ error: 'Instagram profile lookup is misconfigured.' }, { status: 500 });
  }

  try {
    const graphUrl = new URL(`https://graph.facebook.com/${graphVersion}/${accountId}`);
    graphUrl.searchParams.set('fields', `business_discovery.username(${username}){username,profile_picture_url}`);
    graphUrl.searchParams.set('access_token', accessToken);

    const profileResponse = await fetch(graphUrl, { cache: 'no-store' });
    if (!profileResponse.ok) {
      return NextResponse.json({ error: 'Instagram did not return this profile photo.' }, { status: 502 });
    }
    const profileResult: unknown = await profileResponse.json();
    if (!profileResult || typeof profileResult !== 'object' || !('business_discovery' in profileResult)) {
      return NextResponse.json({ error: 'This Instagram profile photo is unavailable.' }, { status: 404 });
    }
    const discovery = profileResult.business_discovery;
    if (!discovery || typeof discovery !== 'object' || !('profile_picture_url' in discovery) || typeof discovery.profile_picture_url !== 'string') {
      return NextResponse.json({ error: 'This Instagram profile photo is unavailable.' }, { status: 404 });
    }

    const photoUrl = new URL(discovery.profile_picture_url);
    if (photoUrl.protocol !== 'https:' || !isAllowedImageHost(photoUrl.hostname.toLowerCase())) {
      return NextResponse.json({ error: 'Instagram returned an unsupported photo URL.' }, { status: 502 });
    }

    const photoResponse = await fetch(photoUrl, { cache: 'no-store' });
    const contentType = photoResponse.headers.get('content-type')?.split(';')[0].toLowerCase() ?? '';
    if (!photoResponse.ok || !contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Could not load this Instagram profile photo.' }, { status: 502 });
    }
    const contentLength = Number(photoResponse.headers.get('content-length') ?? 0);
    if (contentLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'The Instagram profile photo is too large.' }, { status: 413 });
    }
    const photo = Buffer.from(await photoResponse.arrayBuffer());
    if (photo.byteLength === 0 || photo.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: 'The Instagram profile photo is too large or empty.' }, { status: 413 });
    }

    return NextResponse.json({ imageData: `data:${contentType};base64,${photo.toString('base64')}` }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Could not load Instagram profile photo:', error);
    return NextResponse.json({ error: 'Could not load this Instagram profile photo.' }, { status: 502 });
  }
}