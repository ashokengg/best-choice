import { GET_TOGETHER_GENDERS, GET_TOGETHER_RELATIONSHIP_STATUSES } from '@/models/GetTogetherPerson';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export type ValidGetTogetherPerson = {
  name: string;
  gender: typeof GET_TOGETHER_GENDERS[number];
  instagram: string;
  linkedin: string;
  contactEmail: string;
  emailConsent: boolean;
  passion: string;
  relationshipStatus: typeof GET_TOGETHER_RELATIONSHIP_STATUSES[number];
  image: string;
  favoriteSongTitle: string;
  favoriteSongUrl: string;
  favoriteSongAudio: string;
  pinyoSound: string;
};

export type ValidGetTogetherGroup = {
  name: string;
  eventDate: Date | null;
  eventLocation: string;
  eventNotes: string;
};

type ValidationResult<T> = { value: T } | { error: string };

function normalizeInstagramProfile(value: unknown): string | null {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const cleanValue = value.trim();
  if (!cleanValue) return '';
  if (cleanValue.length > 2048) return null;

  const handle = cleanValue.replace(/^@/, '');
  if (/^[a-zA-Z0-9._]{1,30}$/.test(handle)) return `https://www.instagram.com/${handle}/`;

  let profileUrl: URL;
  try {
    profileUrl = new URL(/^https?:\/\//i.test(cleanValue) ? cleanValue : `https://${cleanValue}`);
  } catch {
    return null;
  }

  if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(profileUrl.hostname.toLowerCase())) return null;
  const username = profileUrl.pathname.split('/').filter(Boolean)[0] ?? '';
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(username)) return null;
  return `https://www.instagram.com/${username}/`;
}

function isValidImageData(value: unknown): value is string {
  if (value === '') return true;
  if (typeof value !== 'string') return false;
  const match = value.match(/^data:image\/(?:png|jpe?g|webp|gif|avif);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) return false;

  const base64 = match[1];
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding <= MAX_IMAGE_BYTES;
}

function isValidAudioData(value: unknown): value is string {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string') return false;
  const match = value.match(/^data:audio\/(?:mpeg|mp3|wav|x-wav|ogg|webm|mp4|aac);base64,([A-Za-z0-9+/]+={0,2})$/i);
  if (!match) return false;
  const base64 = match[1];
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding <= 256 * 1024;
}

function normalizeHttpsLink(value: unknown, label: string): ValidationResult<string> {
  if (value === undefined || value === null || value === '') return { value: '' };
  if (typeof value !== 'string') return { error: `Enter a valid ${label} link.` };
  const cleanValue = value.trim();
  if (!cleanValue) return { value: '' };
  try {
    const parsed = new URL(cleanValue);
    if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) return { error: `Enter a valid ${label} HTTPS link.` };
    return { value: parsed.toString() };
  } catch {
    return { error: `Enter a valid ${label} link.` };
  }
}

export function validateGetTogetherGroupName(value: unknown): ValidationResult<string> {
  if (typeof value !== 'string') return { error: 'Enter a plan group name.' };
  const name = value.trim();
  if (!name || name.length > 80) return { error: 'Plan group names must be between 1 and 80 characters.' };
  return { value: name };
}

export function validateGetTogetherGroup(value: unknown): ValidationResult<ValidGetTogetherGroup> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Enter plan group details.' };
  const body = value as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const eventLocation = typeof body.eventLocation === 'string' ? body.eventLocation.trim() : '';
  const eventNotes = typeof body.eventNotes === 'string' ? body.eventNotes.trim() : '';
  const eventDateValue = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';

  if (!name || name.length > 80) return { error: 'Plan group names must be between 1 and 80 characters.' };
  if (eventLocation.length > 160) return { error: 'Location must be 160 characters or fewer.' };
  if (eventNotes.length > 500) return { error: 'Event details must be 500 characters or fewer.' };

  let eventDate: Date | null = null;
  if (eventDateValue) {
    eventDate = new Date(eventDateValue);
    if (!Number.isFinite(eventDate.getTime())) return { error: 'Enter a valid event date.' };
  }

  return { value: { name, eventDate, eventLocation, eventNotes } };
}

export function validateGetTogetherPerson(value: unknown): ValidationResult<ValidGetTogetherPerson> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { error: 'Enter all required profile details.' };
  const body = value as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const gender = body.gender;
  const instagram = normalizeInstagramProfile(body.instagram);
  const linkedin = normalizeHttpsLink(body.linkedin, 'LinkedIn');
  const favoriteSongUrl = normalizeHttpsLink(body.favoriteSongUrl, 'song');
  const contactEmail = typeof body.contactEmail === 'string' ? body.contactEmail.trim().toLowerCase() : '';
  const emailConsent = body.emailConsent === true;
  const passion = typeof body.passion === 'string' ? body.passion.trim() : '';
  const relationshipStatus = body.relationshipStatus;
  const favoriteSongTitle = typeof body.favoriteSongTitle === 'string' ? body.favoriteSongTitle.trim() : '';
  const favoriteSongAudio = body.favoriteSongAudio ?? '';
  const pinyoSound = body.pinyoSound ?? '';

  if (!name || name.length > 10) return { error: 'Name is required and must be 10 characters or fewer.' };
  if (typeof gender !== 'string' || !GET_TOGETHER_GENDERS.includes(gender as typeof GET_TOGETHER_GENDERS[number])) {
    return { error: 'Choose a valid gender.' };
  }
  if (instagram === null) return { error: 'Enter a valid Instagram username or profile link.' };
  if ('error' in linkedin) return linkedin;
  if ('error' in favoriteSongUrl) return favoriteSongUrl;
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) return { error: 'Enter a valid contact email address.' };
  if (contactEmail.length > 254) return { error: 'Contact email must be 254 characters or fewer.' };
  if (favoriteSongTitle.length > 120) return { error: 'Song title must be 120 characters or fewer.' };
  if (!isValidAudioData(favoriteSongAudio) || !isValidAudioData(pinyoSound)) {
    return { error: 'Audio uploads must be supported audio files no larger than 256 KB.' };
  }
  if (!passion || passion.length > 250) return { error: 'Passion is required and must be 250 characters or fewer.' };
  if (typeof relationshipStatus !== 'string' || !GET_TOGETHER_RELATIONSHIP_STATUSES.includes(relationshipStatus as typeof GET_TOGETHER_RELATIONSHIP_STATUSES[number])) {
    return { error: 'Choose a valid marital status.' };
  }
  if (!isValidImageData(body.image)) return { error: 'A valid image up to 2 MB is required.' };

  return {
    value: {
      name,
      gender: gender as ValidGetTogetherPerson['gender'],
      instagram,
      linkedin: linkedin.value,
      contactEmail,
      emailConsent: Boolean(contactEmail && emailConsent),
      passion,
      relationshipStatus: relationshipStatus as ValidGetTogetherPerson['relationshipStatus'],
      image: body.image,
      favoriteSongTitle,
      favoriteSongUrl: favoriteSongUrl.value,
      favoriteSongAudio: favoriteSongAudio as string,
      pinyoSound: pinyoSound as string,
    },
  };
}
