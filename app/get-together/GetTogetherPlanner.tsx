'use client';

import Image from 'next/image';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import InstagramIcon from '@mui/icons-material/Instagram';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import GroupWorkspace from './GroupWorkspace';
import Spotlight from './Spotlight';
import { createPeopleTemplateXlsx, readFirstXlsxWorksheet } from './xlsxWorkbook';
import styles from './GetTogetherPlanner.module.css';

type RelationshipStatus = 'Married' | 'Not married';
type Gender = 'Woman' | 'Man' | 'Non-binary' | 'Prefer not to say';
type GroupStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
type GroupFilter = 'all' | 'active' | 'on_hold' | 'completed';

type PlanPerson = {
  id: string;
  name: string;
  instagram: string;
  passion: string;
  relationshipStatus: RelationshipStatus;
  gender: Gender;
  image: string;
  canEdit: boolean;
  linkedin: string;
  contactEmail: string;
  emailConsent: boolean;
  favoriteSongAudio: string;
  pinyoSound: string;
};

type GroupMember = {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'MEMBER';
  isCreator: boolean;
  isCurrentUser: boolean;
  joinedAt: string | null;
};

type GroupInvitation = {
  id: string;
  createdAt: string;
  expiresAt: string;
  status: 'PENDING' | 'EXPIRED';
};

type GroupActivity = {
  id: string;
  action: string;
  createdAt: string;
  metadata: Record<string, unknown>;
};

type PlanGroup = {
  id: string;
  name: string;
  ownerId: string;
  eventDate: string | null;
  eventLocation: string;
  eventNotes: string;
  status: GroupStatus;
  onHoldReason: string;
  statusChangedAt: string | null;
  completedAt: string | null;
  closingMessage: string;
  isAdmin: boolean;
  memberCount: number;
  members: GroupMember[];
  invitations: GroupInvitation[];
  pinyoEnabled: boolean;
  finalDestinationId: string | null;
  destinationCount: number;
  recentActivity: GroupActivity[];
  people: PlanPerson[];
};

type BulkPersonRow = {
  rowNumber: number;
  name: string;
  gender: Gender | '';
  passion: string;
  relationshipStatus: RelationshipStatus | '';
  instagram: string;
  linkedin: string;
  contactEmail: string;
  emailConsent: boolean;
  errors: string[];
};

class GetTogetherApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GetTogetherApiError';
    this.status = status;
  }
}

async function readApiResponse<T>(response: Response, fallbackMessage: string): Promise<T> {
  let result: unknown = null;
  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok) {
    const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
      ? result.error
      : fallbackMessage;
    throw new GetTogetherApiError(message, response.status);
  }

  return result as T;
}

function isPlanGroupList(value: unknown): value is PlanGroup[] {
  if (!Array.isArray(value)) return false;
  return value.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const group = item as Record<string, unknown>;
    return typeof group.id === 'string'
      && typeof group.name === 'string'
      && typeof group.ownerId === 'string'
      && (group.status === 'ACTIVE' || group.status === 'ON_HOLD' || group.status === 'COMPLETED')
      && typeof group.isAdmin === 'boolean'
      && typeof group.memberCount === 'number'
      && Array.isArray(group.members)
      && Array.isArray(group.invitations)
      && Array.isArray(group.recentActivity)
      && Array.isArray(group.people)
      && group.people.every((person) => {
        if (!person || typeof person !== 'object') return false;
        const profile = person as Record<string, unknown>;
        return typeof profile.id === 'string'
          && typeof profile.name === 'string'
          && typeof profile.canEdit === 'boolean'
          && typeof profile.instagram === 'string'
          && typeof profile.passion === 'string'
          && typeof profile.image === 'string'
          && (profile.gender === 'Woman' || profile.gender === 'Man' || profile.gender === 'Non-binary' || profile.gender === 'Prefer not to say')
          && (profile.relationshipStatus === 'Married' || profile.relationshipStatus === 'Not married');
      });
  });
}

function getAvatarClass(gender?: Gender) {
  switch (gender) {
    case 'Woman': return styles.avatarWoman;
    case 'Man': return styles.avatarMan;
    case 'Non-binary': return styles.avatarNonBinary;
    default: return styles.avatarNeutral;
  }
}

function normalizeBulkHeader(value: string) {
  return value.toLowerCase().replace(/\([^)]*\)/g, '').replace(/required|optional/g, '').replace(/[^a-z0-9]/g, '');
}

function findBulkColumn(headers: string[], aliases: string[]) {
  const normalizedAliases = new Set(aliases.map(normalizeBulkHeader));
  return headers.findIndex((header) => normalizedAliases.has(normalizeBulkHeader(header)));
}

function normalizeBulkGender(value: string): Gender | '' {
  const normalized = value.trim().toLowerCase().replace(/[\s-]+/g, ' ');
  if (['woman', 'female', 'f'].includes(normalized)) return 'Woman';
  if (['man', 'male', 'm'].includes(normalized)) return 'Man';
  if (['non binary', 'nonbinary'].includes(normalized)) return 'Non-binary';
  if (['prefer not to say', 'prefer not'].includes(normalized)) return 'Prefer not to say';
  return '';
}

function normalizeBulkRelationship(value: string): RelationshipStatus | '' {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, ' ');
  if (normalized === 'married') return 'Married';
  if (['not married', 'single', 'unmarried'].includes(normalized)) return 'Not married';
  return '';
}

function parseBulkPeopleRows(rows: Array<{ rowNumber: number; cells: string[] }>): BulkPersonRow[] {
  const headerRow = rows.find((row) => row.cells.some((cell) => cell.trim()));
  if (!headerRow) throw new Error('The first sheet is empty. Add the column headers from the template and try again.');
  const headers = Array.from({ length: headerRow.cells.length }, (_, index) => headerRow.cells[index] ?? '');
  const columns = {
    name: findBulkColumn(headers, ['name', 'person name']),
    gender: findBulkColumn(headers, ['gender']),
    passion: findBulkColumn(headers, ['passion', 'interest', 'interests']),
    relationshipStatus: findBulkColumn(headers, ['marital status', 'relationship status']),
    instagram: findBulkColumn(headers, ['instagram', 'instagram username', 'instagram link', 'instagram link or username']),
    linkedin: findBulkColumn(headers, ['linkedin', 'linkedin link']),
    contactEmail: findBulkColumn(headers, ['contact email', 'email']),
    emailConsent: findBulkColumn(headers, ['email consent', 'consent']),
  };
  const requiredColumns: Array<[string, number]> = [
    ['Name', columns.name],
    ['Gender', columns.gender],
    ['Passion', columns.passion],
    ['Marital status', columns.relationshipStatus],
  ];
  const missingColumns = requiredColumns.filter(([, index]) => index === -1).map(([label]) => label);
  if (missingColumns.length) throw new Error(`Add these required columns to the first sheet: ${missingColumns.join(', ')}. Download the template for the correct format.`);

  const entries = rows.filter((row) => row.rowNumber > headerRow.rowNumber && row.cells.some((cell) => cell.trim()));
  if (entries.length > 100) throw new Error('Upload up to 100 people at a time. Split this sheet into smaller batches.');

  const valueAt = (cells: string[], index: number) => index < 0 ? '' : (cells[index] ?? '').trim();
  return entries.map((row) => {
    const name = valueAt(row.cells, columns.name);
    const genderText = valueAt(row.cells, columns.gender);
    const gender = normalizeBulkGender(genderText);
    const passion = valueAt(row.cells, columns.passion);
    const relationshipText = valueAt(row.cells, columns.relationshipStatus);
    const relationshipStatus = normalizeBulkRelationship(relationshipText);
    const instagramText = valueAt(row.cells, columns.instagram);
    const instagram = instagramText ? normalizeInstagramProfile(instagramText) : '';
    const linkedinText = valueAt(row.cells, columns.linkedin);
    let linkedin = '';
    const errors: string[] = [];

    if (!name) errors.push('Name is required.');
    else if (name.length > 10) errors.push('Name must be 10 characters or fewer.');
    if (!gender) errors.push('Choose Woman, Man, Non-binary, or Prefer not to say for gender.');
    if (!passion) errors.push('Passion is required.');
    else if (passion.length > 250) errors.push('Passion must be 250 characters or fewer.');
    if (!relationshipStatus) errors.push('Choose Married or Not married for marital status.');
    if (instagram === null) errors.push('Enter a valid Instagram username or profile link.');

    if (linkedinText) {
      try {
        const parsed = new URL(linkedinText);
        if (parsed.protocol !== 'https:' || !parsed.hostname.includes('.')) throw new Error();
        linkedin = parsed.toString();
      } catch {
        errors.push('Enter a valid HTTPS LinkedIn link.');
      }
    }

    const contactEmail = valueAt(row.cells, columns.contactEmail).toLowerCase();
    if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) errors.push('Enter a valid contact email.');
    if (contactEmail.length > 254) errors.push('Contact email must be 254 characters or fewer.');
    const consentText = valueAt(row.cells, columns.emailConsent).toLowerCase();
    if (consentText && !['yes', 'true', '1', 'no', 'false', '0'].includes(consentText)) errors.push('Email consent must be Yes or No.');

    return {
      rowNumber: row.rowNumber,
      name,
      gender,
      passion,
      relationshipStatus,
      instagram: instagram || '',
      linkedin,
      contactEmail,
      emailConsent: ['yes', 'true', '1'].includes(consentText),
      errors,
    };
  });
}

function normalizeInstagramProfile(value: string): string | null {
  const cleanValue = value.trim();
  if (!cleanValue) return '';

  const handle = cleanValue.replace(/^@/, '');
  if (/^[a-zA-Z0-9._]{1,30}$/.test(handle)) {
    return `https://www.instagram.com/${handle}/`;
  }

  let profileUrl: URL;
  try {
    profileUrl = new URL(/^https?:\/\//i.test(cleanValue) ? cleanValue : `https://${cleanValue}`);
  } catch {
    return null;
  }
  if (!['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(profileUrl.hostname.toLowerCase())) {
    return null;
  }
  return profileUrl.toString();
}

function getInstagramHandle(profileUrl: string) {
  try {
    const username = decodeURIComponent(new URL(profileUrl).pathname.split('/').filter(Boolean)[0] ?? '');
    return username ? `@${username}` : profileUrl;
  } catch {
    return profileUrl;
  }
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read this image.'));
    };
    reader.onerror = () => reject(new Error('Could not read this image.'));
    reader.readAsDataURL(file);
  });
}

function readAudio(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read this audio file.'));
    reader.onerror = () => reject(new Error('Could not read this audio file.'));
    reader.readAsDataURL(file);
  });
}

let activeProfileAudio: HTMLAudioElement | null = null;
function playUploadedAudio(audioData: string) {
  if (!audioData.startsWith('data:audio/')) return;
  if (activeProfileAudio) {
    activeProfileAudio.pause();
    activeProfileAudio.currentTime = 0;
  }
  activeProfileAudio = new Audio(audioData);
  void activeProfileAudio.play().catch(() => undefined);
}

async function fetchInstagramProfileImage(profileUrl: string) {
  const username = decodeURIComponent(new URL(profileUrl).pathname.split('/').filter(Boolean)[0] ?? '');
  if (!username) return '';

  try {
    const response = await fetch(`/api/get-together/instagram-profile?username=${encodeURIComponent(username)}`);
    if (!response.ok) return '';
    const result: unknown = await response.json();
    if (result && typeof result === 'object' && 'imageData' in result && typeof result.imageData === 'string' && result.imageData.startsWith('data:image/')) {
      return result.imageData;
    }
  } catch {
    return '';
  }
  return '';
}
function ProfileDropdown({
  label,
  onChange,
  options,
  placeholder,
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
  value: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!isOpen) return;

    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen]);

  const chooseOption = (option: string) => {
    onChange(option);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className={`${styles.profileDropdown} ${isOpen ? styles.profileDropdownOpen : ''}`} ref={rootRef}>
      <button
        aria-controls={listboxId}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-required="true"
        className={styles.profileDropdownTrigger}
        onClick={() => setIsOpen((current) => !current)}
        onKeyDown={(event) => { if (event.key === 'Escape') setIsOpen(false); }}
        ref={triggerRef}
        type="button"
      >
        <span className={value ? styles.profileDropdownValue : styles.profileDropdownPlaceholder}>{value || placeholder}</span>
        <KeyboardArrowDownRoundedIcon aria-hidden="true" className={`${styles.profileDropdownChevron} ${isOpen ? styles.profileDropdownChevronOpen : ''}`} />
      </button>
      {isOpen && (
        <div aria-label={`${label} options`} className={styles.profileDropdownPanel} id={listboxId} role="listbox">
          <span className={styles.profileDropdownPanelLabel}>CHOOSE {label.toUpperCase()}</span>
          {options.map((option) => (
            <button
              aria-selected={value === option}
              className={`${styles.profileDropdownOption} ${value === option ? styles.profileDropdownOptionSelected : ''}`}
              key={option}
              onClick={() => chooseOption(option)}
              role="option"
              type="button"
            >
              <span>{option}</span>
              {value === option && <CheckRoundedIcon aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function GetTogetherPlanner() {
  const [groups, setGroups] = useState<PlanGroup[]>([]);
  const [groupsReloadToken, setGroupsReloadToken] = useState(0);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [groupFilter, setGroupFilter] = useState<GroupFilter>(() => {
    if (typeof window === 'undefined') return 'all';
    const requested = new URLSearchParams(window.location.search).get('status');
    return requested === 'active' || requested === 'on_hold' || requested === 'completed' ? requested : 'all';
  });
  const [isGroupFormOpen, setIsGroupFormOpen] = useState(false);
  const [isPersonFormOpen, setIsPersonFormOpen] = useState(false);
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);
  const [isBulkLoading, setIsBulkLoading] = useState(false);
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [bulkRows, setBulkRows] = useState<BulkPersonRow[]>([]);
  const [bulkError, setBulkError] = useState('');
  const [isSpotlightOpen, setIsSpotlightOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [eventDateInput, setEventDateInput] = useState('');
  const [eventLocationInput, setEventLocationInput] = useState('');
  const [eventNotesInput, setEventNotesInput] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [audioClipFile, setAudioClipFile] = useState<File | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');
  const [groupError, setGroupError] = useState('');
  const [notice, setNotice] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [instagramInput, setInstagramInput] = useState('');
  const [relationshipInput, setRelationshipInput] = useState<RelationshipStatus | ''>('');
  const [genderInput, setGenderInput] = useState<Gender | ''>('');
  const [editingPersonId, setEditingPersonId] = useState<string | null>(null);
  const [menuPersonId, setMenuPersonId] = useState<string | null>(null);
  const [profileToView, setProfileToView] = useState<PlanPerson | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ groupId: string; personId: string; name: string } | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [passionInput, setPassionInput] = useState('');
  const [linkedinInput, setLinkedinInput] = useState('');
  const [contactEmailInput, setContactEmailInput] = useState('');
  const [emailConsentInput, setEmailConsentInput] = useState(false);
  const [expandedPassion, setExpandedPassion] = useState<{ name: string; text: string } | null>(null);
  const selectedGroup = groups.find((group) => group.id === selectedGroupId);
  const editingPerson = selectedGroup?.people.find((person) => person.id === editingPersonId);

  useEffect(() => {
    let isCancelled = false;

    const loadGroups = async () => {
      setIsReady(false);
      try {
        const response = await fetch(`/api/get-together/groups?status=${groupFilter}`, { cache: 'no-store' });
        const result = await readApiResponse<{ groups: unknown }>(response, 'Could not load your plan groups.');
        const rawGroups = result.groups;
        if (!isPlanGroupList(rawGroups)) throw new Error('The server returned an invalid plan group list.');
        if (isCancelled) return;
        setGroups(rawGroups);
        const requestedGroup = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('group');
        setSelectedGroupId((current) => rawGroups.some((group) => group.id === current)
          ? current
          : requestedGroup && rawGroups.some((group) => group.id === requestedGroup)
            ? requestedGroup
            : rawGroups[0]?.id ?? '');
        setAuthRequired(false);
      } catch (loadError) {
        if (isCancelled) return;
        if (loadError instanceof GetTogetherApiError && loadError.status === 401) setAuthRequired(true);
        setGroupError(loadError instanceof Error ? loadError.message : 'Could not load your plan groups.');
      } finally {
        if (!isCancelled) setIsReady(true);
      }
    };

    void loadGroups();
    return () => { isCancelled = true; };
  }, [groupFilter, groupsReloadToken]);

  useEffect(() => {
    if (!menuPersonId) return;

    const closeMenuOutsideCard = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && !target.closest('[data-card-menu-surface]')) {
        setMenuPersonId(null);
      }
    };

    document.addEventListener('pointerdown', closeMenuOutsideCard);
    return () => document.removeEventListener('pointerdown', closeMenuOutsideCard);
  }, [menuPersonId]);

  const createGroup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = groupName.trim();
    if (!cleanName) return;
    const normalizedName = cleanName.toLowerCase();
    if (groups.some((group) => group.name.trim().toLowerCase() === normalizedName)) {
      setGroupError('A plan group with this name already exists. Choose a different name.');
      return;
    }
    setGroupError('');

    try {
      const response = await fetch('/api/get-together/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          eventDate: eventDateInput,
          eventLocation: eventLocationInput,
          eventNotes: eventNotesInput,
        }),
      });
      const result = await readApiResponse<{ group: PlanGroup }>(response, 'Could not create the plan group.');
      if (groupFilter !== 'all' && result.group.status.toLowerCase() !== groupFilter) {
        setGroupFilter('all');
      } else {
        setGroups((current) => [...current, result.group]);
      }
      setSelectedGroupId(result.group.id);
      setGroupName('');
      setEventDateInput('');
      setEventLocationInput('');
      setEventNotesInput('');
      setIsGroupFormOpen(false);
      setError('');
      setNotice('Plan group created. Add its people below.');
      setAuthRequired(false);
    } catch (createError) {
      if (createError instanceof GetTogetherApiError && createError.status === 401) setAuthRequired(true);
      setGroupError(createError instanceof Error ? createError.message : 'Could not create the plan group.');
    }
  };

  const updateGroupFilter = (filter: GroupFilter) => {
    const url = new URL(window.location.href);
    if (filter === 'all') url.searchParams.delete('status');
    else url.searchParams.set('status', filter);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    setGroupFilter(filter);
  };

  const resetPersonForm = () => {
    setEditingPersonId(null);
    setNameInput('');
    setInstagramInput('');
    setPassionInput('');
    setRelationshipInput('');
    setGenderInput('');
    setImageFile(null);
    setAudioClipFile(null);
    setLinkedinInput('');
    setContactEmailInput('');
    setEmailConsentInput(false);
    setError('');
    setNotice('');
  };

  const openPersonFormForGroup = (groupId: string) => {
    resetPersonForm();
    setSelectedGroupId(groupId);
    setIsPersonFormOpen(true);
  };

  const closePersonForm = () => setIsPersonFormOpen(false);

  const addPerson = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setNotice('');

    if (!selectedGroup) {
      setError('Create or choose a plan group first.');
      return;
    }
    const name = nameInput.trim();
    if (!name) {
      setError('Enter a name.');
      return;
    }
    if (!genderInput) {
      setError('Choose a gender.');
      return;
    }
    if (!passionInput.trim()) {
      setError('Enter a passion or interest.');
      return;
    }
    if (!relationshipInput) {
      setError('Choose a marital status.');
      return;
    }
    if (imageFile && !['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(imageFile.type)) {
      setError('Choose a PNG, JPEG, WebP, GIF, or AVIF image.');
      return;
    }
    if (imageFile && imageFile.size > 1024 * 1024) {
      setError('Choose an image smaller than 1 MB.');
      return;
    }
    if (audioClipFile && (!audioClipFile.type.startsWith('audio/') || audioClipFile.size > 256 * 1024)) {
      setError('Choose an audio clip smaller than 256 KB.');
      return;
    }

    const instagramUrl = normalizeInstagramProfile(instagramInput);
    if (instagramUrl === null) {
      setError('Enter an Instagram username or profile link.');
      return;
    }

    const isEditing = Boolean(editingPersonId);
    const existingPerson = selectedGroup.people.find((person) => person.id === editingPersonId);
    try {
      const image = imageFile
        ? await readImage(imageFile)
        : existingPerson?.image || (instagramUrl ? await fetchInstagramProfileImage(instagramUrl) : '');
      if (!image) {
        setError('Add an image or use an Instagram profile with a photo available.');
        return;
      }
      const audioClip = audioClipFile
        ? await readAudio(audioClipFile)
        : existingPerson?.favoriteSongAudio || existingPerson?.pinyoSound || '';
      const personData = {
        name,
        instagram: instagramUrl,
        passion: passionInput.trim(),
        relationshipStatus: relationshipInput,
        gender: genderInput,
        image,
        linkedin: linkedinInput.trim(),
        contactEmail: contactEmailInput.trim(),
        emailConsent: emailConsentInput,
        favoriteSongAudio: audioClip,
        pinyoSound: audioClip,
      };
      const response = await fetch(
        isEditing
          ? `/api/get-together/groups/${selectedGroup.id}/people/${editingPersonId}`
          : `/api/get-together/groups/${selectedGroup.id}/people`,
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(personData),
        },
      );
      const result = await readApiResponse<{ person: PlanPerson }>(response, 'Could not save this person.');
      const person = result.person;
      setGroups((current) => current.map((group) => {
        if (group.id !== selectedGroup.id) return group;
        return isEditing
          ? { ...group, people: group.people.map((currentPerson) => currentPerson.id === person.id ? person : currentPerson) }
          : { ...group, people: [...group.people, person] };
      }));
      resetPersonForm();
      setIsPersonFormOpen(false);
      setNotice(isEditing ? `${name}'s profile was updated.` : `${name} was added to ${selectedGroup.name}.`);
      setAuthRequired(false);
    } catch (readError) {
      if (readError instanceof GetTogetherApiError && readError.status === 401) setAuthRequired(true);
      setError(readError instanceof Error ? readError.message : 'Could not save this person.');
    }
  };

  const openBulkUpload = () => {
    setBulkRows([]);
    setBulkError('');
    setIsBulkUploadOpen(true);
  };

  const handleBulkSheetChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    setBulkRows([]);
    setBulkError('');
    setIsBulkLoading(true);
    try {
      const rows = await readFirstXlsxWorksheet(file);
      const parsedRows = parseBulkPeopleRows(rows);
      if (parsedRows.length === 0) throw new Error('No people rows were found. Add people below the header row and try again.');
      setBulkRows(parsedRows);
    } catch (readError) {
      setBulkError(readError instanceof Error ? readError.message : 'Could not read this Excel sheet.');
    } finally {
      setIsBulkLoading(false);
    }
  };

  const downloadBulkTemplate = () => {
    const workbook = createPeopleTemplateXlsx();
    const file = new Blob([workbook], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'get-together-people-template.xlsx';
    link.click();
    URL.revokeObjectURL(url);
  };

  const importBulkPeople = async () => {
    if (!selectedGroup) {
      setBulkError('Choose an active group before uploading people.');
      return;
    }
    const validRows = bulkRows.filter((row) => row.errors.length === 0);
    if (!validRows.length) return;
    setIsBulkSaving(true);
    setBulkError('');
    try {
      const people = [] as Array<{
        name: string;
        gender: Gender | '';
        passion: string;
        relationshipStatus: RelationshipStatus | '';
        instagram: string;
        linkedin: string;
        contactEmail: string;
        emailConsent: boolean;
        image: string;
      }>;
      for (let offset = 0; offset < validRows.length; offset += 6) {
        const chunk = validRows.slice(offset, offset + 6);
        const enriched = await Promise.all(chunk.map(async (row) => ({
          name: row.name,
          gender: row.gender,
          passion: row.passion,
          relationshipStatus: row.relationshipStatus,
          instagram: row.instagram,
          linkedin: row.linkedin,
          contactEmail: row.contactEmail,
          emailConsent: row.emailConsent,
          image: row.instagram ? await fetchInstagramProfileImage(row.instagram) : '',
        })));
        people.push(...enriched);
      }

      const response = await fetch(`/api/get-together/groups/${selectedGroup.id}/people/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ people }),
      });
      const result = await readApiResponse<{ people: PlanPerson[] }>(response, 'Could not add people from this Excel sheet.');
      setGroups((current) => current.map((group) => group.id === selectedGroup.id
        ? { ...group, people: [...group.people, ...result.people] }
        : group,
      ));
      const skippedCount = bulkRows.length - validRows.length;
      setNotice(`${result.people.length} ${result.people.length === 1 ? 'person was' : 'people were'} added to ${selectedGroup.name}.${skippedCount ? ` ${skippedCount} row${skippedCount === 1 ? '' : 's'} with errors were skipped.` : ''}`);
      setBulkRows([]);
      setBulkError('');
      setIsBulkUploadOpen(false);
      setAuthRequired(false);
    } catch (bulkSaveError) {
      if (bulkSaveError instanceof GetTogetherApiError && bulkSaveError.status === 401) setAuthRequired(true);
      setBulkError(bulkSaveError instanceof Error ? bulkSaveError.message : 'Could not add people from this Excel sheet.');
    } finally {
      setIsBulkSaving(false);
    }
  };

  const closeCardMenu = () => {
    setMenuPersonId(null);
  };

  const startEditingPerson = (person: PlanPerson) => {
    setEditingPersonId(person.id);
    setNameInput(person.name);
    setInstagramInput(person.instagram ?? '');
    setPassionInput(person.passion ?? '');
    setRelationshipInput(person.relationshipStatus ?? '');
    setGenderInput(person.gender ?? '');
    setLinkedinInput(person.linkedin ?? '');
    setContactEmailInput(person.contactEmail ?? '');
    setEmailConsentInput(person.emailConsent ?? false);
    setImageFile(null);
    setAudioClipFile(null);
    closeCardMenu();
    setError('');
    setNotice('Editing this profile. Choose a new image only if you want to replace the current one.');
    document.getElementById('person-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const confirmDeletePerson = async () => {
    if (!deleteTarget || !deleteReason.trim()) return;
    setDeleteError('');

    try {
      const response = await fetch(`/api/get-together/groups/${deleteTarget.groupId}/people/${deleteTarget.personId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });
      await readApiResponse<{ deleted: boolean }>(response, 'Could not delete this person.');
      setGroups((current) => current.map((group) => group.id === deleteTarget.groupId
        ? { ...group, people: group.people.filter((person) => person.id !== deleteTarget.personId) }
        : group,
      ));
      setNotice('');
      setDeleteTarget(null);
      setDeleteReason('');
      setAuthRequired(false);
    } catch (deleteRequestError) {
      if (deleteRequestError instanceof GetTogetherApiError && deleteRequestError.status === 401) setAuthRequired(true);
      setDeleteError(deleteRequestError instanceof Error ? deleteRequestError.message : 'Could not delete this person.');
    }
  };

  const renderPersonForm = () => (
    <form className={styles.personForm} onSubmit={addPerson}>
      <label>
        Name *
        <input autoComplete="name" maxLength={10} name="name" onChange={(event) => setNameInput(event.target.value)} placeholder="Person's name" required value={nameInput} />
      </label>
      <label>
        Gender *
        <ProfileDropdown
          label="gender"
          onChange={(value) => setGenderInput(value as Gender | '')}
          options={['Woman', 'Man', 'Non-binary', 'Prefer not to say']}
          placeholder="Choose an option"
          value={genderInput}
        />
      </label>
      <label>
        Instagram link or username (optional)
        <input name="instagram" onChange={(event) => setInstagramInput(event.target.value)} placeholder="@username or instagram.com/username" type="text" value={instagramInput} />
      </label>
      <label>
        Marital status *
        <ProfileDropdown
          label="marital status"
          onChange={(value) => setRelationshipInput(value as RelationshipStatus | '')}
          options={['Married', 'Not married']}
          placeholder="Choose an option"
          value={relationshipInput}
        />
      </label>
      <label>
        LinkedIn profile (optional)
        <input autoComplete="url" onChange={(event) => setLinkedinInput(event.target.value)} placeholder="https://linkedin.com/in/username" type="url" value={linkedinInput} />
      </label>
      <label>
        Contact email (optional)
        <input autoComplete="email" onChange={(event) => setContactEmailInput(event.target.value)} placeholder="name@example.com" type="email" value={contactEmailInput} />
      </label>
      {contactEmailInput.trim() && <label className={styles.emailConsentLabel}><input checked={emailConsentInput} onChange={(event) => setEmailConsentInput(event.target.checked)} type="checkbox" /> They agree to receive one event thank-you email after this plan is completed.</label>}
      <label className={styles.fullWidth}>
        <span className={styles.passionFieldHeader}>
          <span>Passion *</span>
          <span aria-label={`${passionInput.length} of 250 characters`} className={`${styles.passionCounter} ${passionInput.length === 250 ? styles.passionCounterFull : ''}`}>
            {passionInput.length}/250
          </span>
        </span>
        <textarea maxLength={250} name="passion" onChange={(event) => setPassionInput(event.target.value)} placeholder="What do they enjoy?" required rows={3} value={passionInput} />
      </label>
      <div className={`${styles.fullWidth} ${styles.uploadFieldsRow}`}>
        <label>
          Image *
          <span className={styles.imageUploadTile}>
            <input
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              aria-label="Add profile image, required"
              aria-required="true"
              className={styles.imageFileInput}
              name="image"
              onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
              type="file"
            />
            <span aria-hidden="true" className={styles.imageAddIcon}><AddRoundedIcon /></span>
            <span className={styles.imageUploadTitle}>{imageFile ? 'Image selected' : 'Add an image'}</span>
            {imageFile && <span className={styles.imageFileName}>{imageFile.name}</span>}
          </span>
          <span className={styles.fieldHint}>Upload a photo or use an available Instagram profile photo.</span>
        </label>
        <label>
          Audio clip (optional)
          <span className={styles.imageUploadTile}>
            <input
              accept="audio/*"
              aria-label="Add or replace an audio clip, optional"
              className={styles.imageFileInput}
              onChange={(event) => setAudioClipFile(event.target.files?.[0] ?? null)}
              type="file"
            />
            <span aria-hidden="true" className={styles.imageAddIcon}><AddRoundedIcon /></span>
            <span className={styles.imageUploadTitle}>{audioClipFile ? 'Audio clip selected' : editingPerson?.favoriteSongAudio || editingPerson?.pinyoSound ? 'Replace audio clip' : 'Add an audio clip'}</span>
            {audioClipFile ? <span className={styles.imageFileName}>{audioClipFile.name}</span> : editingPerson?.favoriteSongAudio || editingPerson?.pinyoSound ? <span className={styles.imageFileName}>Audio clip already attached</span> : null}
          </span>
          <span className={styles.fieldHint}>Up to 256 KB. Used for profile playback and PINYO.</span>
        </label>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}
      <div className={`${styles.formActions} ${styles.fullWidth}`}>
        {editingPersonId && <button className={styles.secondaryButton} onClick={resetPersonForm} type="button">Cancel edit</button>}
        <button className={styles.primaryButton} disabled={!selectedGroup || selectedGroup.status !== 'ACTIVE' || !isReady || authRequired} type="submit">
          {editingPersonId ? 'Save changes' : `Add person to ${selectedGroup?.name ?? 'group'}`}
        </button>
      </div>
    </form>
  );

  return (
    <main className={styles.page}>
      <section aria-labelledby="planner-title" className={styles.intro}>
        <p className={styles.eyebrow}>Make a plan together</p>
        <h1 id="planner-title">Your people, all in one place.</h1>
        <p>Create a plan group, then add the people joining it. Their profiles will appear in the group you select.</p>
        {authRequired && (
          <p className={styles.authNotice} role="alert">
            Sign in to create and manage your Get Together groups. <Link href="/login">Sign in</Link>
          </p>
        )}
      </section>

      <div className={styles.columns}>
        <section aria-labelledby="groups-title" className={styles.card + ' ' + styles.groupsCard}>
          <div className={styles.sectionHeading + ' ' + styles.groupsSectionHeading}>
            <span className={styles.step}>01</span>
            <div>
              <h2 id="groups-title">Your plan groups</h2>
              <p>Manage shared events and memberships.</p>
            </div>
            <button className={styles.groupAddPersonButton} disabled={!isReady || authRequired} onClick={() => { setGroupError(''); setIsGroupFormOpen(true); }} type="button">
              <AddRoundedIcon aria-hidden="true" />
              <span>Create group</span>
            </button>
          </div>
          <div aria-label="Your plan groups" className={styles.groupList} role="region" tabIndex={0}>
            {groups.length === 0 ? (
              <div className={styles.groupEmptyState}>
                <p className={styles.emptyState}>{groupFilter === 'all' ? 'Your plan groups will show here after you create one.' : 'No ' + groupFilter.replace('_', ' ') + ' events found.'}</p>
                {groupFilter === 'all' && <button className={styles.secondaryButton} onClick={() => setIsGroupFormOpen(true)} type="button">Create your first group</button>}
              </div>
            ) : groups.map((group) => (
              <button
                aria-pressed={group.id === selectedGroupId}
                className={`${styles.groupOption} ${group.id === selectedGroupId ? styles.groupOptionActive : ''}`}
                key={group.id}
                onClick={() => { if (editingPersonId) resetPersonForm(); setSelectedGroupId(group.id); setNotice(''); setError(''); }}
                type="button"
              >
                <span className={styles.groupName}>{group.name}</span>
                <span className={styles.groupOptionMeta}>
                  <span className={styles.groupStatusBadge + ' ' + (group.status === 'ACTIVE' ? styles.groupStatusActive : group.status === 'ON_HOLD' ? styles.groupStatusOnHold : styles.groupStatusCompleted)}>{group.status.replace('_', ' ')}</span>
                  <span className={styles.groupCount}>{group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section aria-labelledby="person-title" className={styles.card}>
          <div className={styles.sectionHeading}>
            <span className={styles.step}>02</span>
            <div>
              <h2 id="person-title">{editingPersonId ? 'Edit person details' : 'Add person details'}</h2>
              <p>{editingPersonId ? 'Update this profile, then save your changes.' : selectedGroup ? `Adding to ${selectedGroup.name}` : 'Choose a group to get started.'}</p>
            </div>
          </div>
          {renderPersonForm()}
        </section>
      </div>

      {isGroupFormOpen && (
        <div className={styles.profileBackdrop} onClick={() => setIsGroupFormOpen(false)} role="presentation">
          <section
            aria-labelledby="group-create-title"
            aria-modal="true"
            className={styles.card + ' ' + styles.groupFormDialog}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => { if (event.key === 'Escape') setIsGroupFormOpen(false); }}
            role="dialog"
          >
            <header className={styles.groupFormDialogHeader}>
              <div>
                <p className={styles.eyebrow}>Together</p>
                <h2 id="group-create-title">Create a plan group</h2>
                <p>Add the event details now or fill them in later.</p>
              </div>
              <button aria-label="Close create group" className={styles.secondaryButton} onClick={() => setIsGroupFormOpen(false)} type="button">Close</button>
            </header>
            <form className={styles.groupCreateDialogForm} onSubmit={createGroup}>
              <label htmlFor="plan-group-name">Group name *</label>
              <input autoComplete="off" id="plan-group-name" maxLength={80} onChange={(event) => setGroupName(event.target.value)} placeholder="Weekend brunch, birthday..." required value={groupName} />
              <div className={styles.groupOptionalFields}>
                <label>
                  Event date (optional)
                  <input onChange={(event) => setEventDateInput(event.target.value)} type="date" value={eventDateInput} />
                </label>
                <label>
                  Location (optional)
                  <input maxLength={160} onChange={(event) => setEventLocationInput(event.target.value)} placeholder="City or venue" value={eventLocationInput} />
                </label>
              </div>
              <label htmlFor="plan-event-notes">Event details (optional)</label>
              <textarea id="plan-event-notes" maxLength={500} onChange={(event) => setEventNotesInput(event.target.value)} placeholder="Add helpful context for your group." rows={3} value={eventNotesInput} />
              {groupError && <p className={styles.error} role="alert">{groupError}</p>}
              <div className={styles.formActions}>
                <button className={styles.secondaryButton} onClick={() => setIsGroupFormOpen(false)} type="button">Cancel</button>
                <button className={styles.primaryButton} disabled={!isReady || authRequired} type="submit">Create group</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {isPersonFormOpen && selectedGroup && (
        <div className={styles.profileBackdrop} onClick={closePersonForm} role="presentation">
          <section
            aria-labelledby="person-modal-title"
            aria-modal="true"
            className={`${styles.card} ${styles.personFormDialog}`}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => { if (event.key === 'Escape') closePersonForm(); }}
            role="dialog"
          >
            <header className={styles.personFormDialogHeader}>
              <div className={styles.sectionHeading}>
                <span className={styles.step}>02</span>
                <div>
                  <h2 id="person-modal-title">Add person details</h2>
                  <p>Adding to {selectedGroup.name}</p>
                </div>
              </div>
              <button aria-label="Close person details" className={styles.secondaryButton} onClick={closePersonForm} type="button">Close</button>
            </header>
            {renderPersonForm()}
          </section>
        </div>
      )}

      {isBulkUploadOpen && selectedGroup && (
        <div className={styles.profileBackdrop} onClick={() => { if (!isBulkSaving) setIsBulkUploadOpen(false); }} role="presentation">
          <section
            aria-labelledby="bulk-upload-title"
            aria-modal="true"
            className={`${styles.card} ${styles.bulkImportDialog}`}
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => { if (event.key === 'Escape' && !isBulkSaving) setIsBulkUploadOpen(false); }}
            role="dialog"
          >
            <header className={styles.bulkImportHeader}>
              <div>
                <p className={styles.eyebrow}>Quick add</p>
                <h2 id="bulk-upload-title">Upload people from Excel</h2>
                <p>Add up to 100 people to {selectedGroup.name} in one upload.</p>
              </div>
              <button aria-label="Close bulk upload" className={styles.secondaryButton} disabled={isBulkSaving} onClick={() => setIsBulkUploadOpen(false)} type="button">Close</button>
            </header>

            <div className={styles.bulkImportHelp}>
              <p><strong>Required columns:</strong> Name, Gender, Passion, Marital status.</p>
              <p><strong>Optional columns:</strong> Instagram, LinkedIn, Contact email, Email consent.</p>
              <p>Names can be up to 10 characters. Photos use an available Instagram profile photo or the gender based avatar.</p>
            </div>

            <div className={styles.bulkImportActions}>
              <button className={styles.bulkTemplateButton} onClick={downloadBulkTemplate} type="button">Download Excel template</button>
              <label className={styles.bulkFilePicker}>
                <FileUploadOutlinedIcon aria-hidden="true" />
                <span>{isBulkLoading ? 'Reading sheet…' : 'Choose .xlsx file'}</span>
                <input
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  aria-label="Choose Excel people sheet"
                  disabled={isBulkLoading || isBulkSaving}
                  onChange={handleBulkSheetChange}
                  type="file"
                />
              </label>
            </div>

            {isBulkLoading && <p className={styles.bulkLoadingMessage} role="status">Checking columns and validating rows…</p>}
            {bulkError && <p className={styles.error} role="alert">{bulkError}</p>}
            {bulkRows.length > 0 && (
              <div className={styles.bulkPreview}>
                <div className={styles.bulkPreviewHeader}>
                  <div>
                    <h3>Import preview</h3>
                    <p>{bulkRows.filter((row) => row.errors.length === 0).length} ready · {bulkRows.filter((row) => row.errors.length > 0).length} need attention</p>
                  </div>
                  <span>{bulkRows.length} rows</span>
                </div>
                <ol className={styles.bulkRowList}>
                  {bulkRows.slice(0, 6).map((row) => (
                    <li className={row.errors.length ? styles.bulkRowInvalid : styles.bulkRowValid} key={row.rowNumber}>
                      <div>
                        <strong>Row {row.rowNumber}</strong>
                        <span>{row.name || 'Name missing'}</span>
                      </div>
                      {row.errors.length ? <small>{row.errors.join(' ')}</small> : <small>{row.gender} · {row.relationshipStatus}</small>}
                    </li>
                  ))}
                </ol>
                {bulkRows.length > 6 && <p className={styles.bulkMoreRows}>Showing the first 6 rows. All row checks are included in the totals above.</p>}
              </div>
            )}

            <div className={styles.bulkImportFooter}>
              <button className={styles.secondaryButton} disabled={isBulkSaving} onClick={() => setIsBulkUploadOpen(false)} type="button">Cancel</button>
              <button
                className={styles.primaryButton}
                disabled={isBulkLoading || isBulkSaving || bulkRows.every((row) => row.errors.length > 0)}
                onClick={importBulkPeople}
                type="button"
              >
                {isBulkSaving ? 'Adding people…' : `Add ${bulkRows.filter((row) => row.errors.length === 0).length} people`}
              </button>
            </div>
          </section>
        </div>
      )}

      <div className={styles.groupStatusFilterBar}>
        <div className={styles.groupStatusFilterCopy}>
          <span>Group status</span>
          <small>Filter the group list and member cards.</small>
        </div>
        <label className={styles.groupFilterControl}>
          <span>Show events</span>
          <select onChange={(event) => updateGroupFilter(event.target.value as GroupFilter)} value={groupFilter}>
            <option value="all">All Events</option>
            <option value="active">Active</option>
            <option value="on_hold">On Hold</option>
            <option value="completed">Completed</option>
          </select>
        </label>
      </div>

      <section aria-labelledby="people-title" className={`${styles.card} ${styles.peopleSection}`}>
        <div className={`${styles.sectionHeading} ${styles.peopleSectionHeading}`}>
          <span className={styles.step}>03</span>
          <div>
            <h2 id="people-title">{selectedGroup ? selectedGroup.name : 'Group members'}</h2>
            <p>{selectedGroup ? 'People added to this plan group.' : 'Select a plan group to see its people.'}</p>
          </div>
          {selectedGroup && (
            <div className={styles.peopleHeaderActions}>
              {selectedGroup.people.length > 0 && <button className={styles.secondaryButton} onClick={() => setIsSpotlightOpen(true)} type="button">Spotlight</button>}
              <button
                className={styles.bulkUploadButton}
                disabled={!isReady || authRequired || selectedGroup.status !== 'ACTIVE'}
                onClick={openBulkUpload}
                type="button"
              >
                <FileUploadOutlinedIcon aria-hidden="true" />
                <span>Bulk upload</span>
              </button>
              <button
                className={styles.groupAddPersonButton}
                disabled={!isReady || authRequired || selectedGroup.status !== 'ACTIVE'}
                onClick={() => openPersonFormForGroup(selectedGroup.id)}
                type="button"
              >
                <AddRoundedIcon aria-hidden="true" />
                <span>Add person</span>
              </button>
            </div>
          )}
        </div>
        {!selectedGroup || selectedGroup.people.length === 0 ? (
          <p className={styles.emptyState}>No people in this group yet. Add the first profile above.</p>
        ) : (
          <div className={styles.peopleGrid}>
            {selectedGroup.people.map((person) => (
              <article
                className={styles.personCard}
                key={person.id}
                onMouseEnter={() => { if (selectedGroup.pinyoEnabled && (person.pinyoSound || person.favoriteSongAudio)) playUploadedAudio(person.pinyoSound || person.favoriteSongAudio); }}
                onTouchStart={() => { if (selectedGroup.pinyoEnabled && (person.pinyoSound || person.favoriteSongAudio)) playUploadedAudio(person.pinyoSound || person.favoriteSongAudio); }}
                onFocus={() => { if (selectedGroup.pinyoEnabled && (person.pinyoSound || person.favoriteSongAudio)) playUploadedAudio(person.pinyoSound || person.favoriteSongAudio); }}
              >
                <button
                  aria-controls={menuPersonId === person.id ? `person-card-menu-${person.id}` : undefined}
                  aria-expanded={menuPersonId === person.id}
                  aria-haspopup="menu"
                  aria-label={`More options for ${person.name}`}
                  className={styles.cardMenuButton}
                  data-card-menu-surface
                  onClick={() => setMenuPersonId((current) => current === person.id ? null : person.id)}
                  type="button"
                >
                  <MoreVertRoundedIcon aria-hidden="true" />
                </button>
                {menuPersonId === person.id && (
                  <div
                    className={styles.cardActionMenu}
                    data-card-menu-surface
                    id={`person-card-menu-${person.id}`}
                    onKeyDown={(event) => { if (event.key === 'Escape') closeCardMenu(); }}
                    role="menu"
                  >
                    {person.canEdit && selectedGroup.status === 'ACTIVE' && <button className={styles.cardActionItem} onClick={() => startEditingPerson(person)} role="menuitem" type="button">
                      <span className={styles.cardActionIcon}><EditOutlinedIcon aria-hidden="true" /></span>
                      <span>Edit</span>
                    </button>}
                    <button className={styles.cardActionItem} onClick={() => { setProfileToView(person); closeCardMenu(); }} role="menuitem" type="button">
                      <span className={styles.cardActionIcon}><VisibilityOutlinedIcon aria-hidden="true" /></span>
                      <span>View full profile</span>
                    </button>
                    {person.canEdit && selectedGroup.status === 'ACTIVE' && <button className={`${styles.cardActionItem} ${styles.cardDeleteAction}`} onClick={() => {
                      if (selectedGroup) setDeleteTarget({ groupId: selectedGroup.id, personId: person.id, name: person.name });
                      setNotice('');
                      setDeleteReason('');
                      setDeleteError('');
                      closeCardMenu();
                    }} role="menuitem" type="button">
                      <span className={styles.cardActionIcon}><DeleteOutlineRoundedIcon aria-hidden="true" /></span>
                      <span>Delete</span>
                    </button>}
                  </div>
                )}
                {person.image ? (
                  <Image alt={`${person.name}'s profile`} className={styles.personImage} height={76} src={person.image} unoptimized width={76} />
                ) : (
                  <div aria-label={`${person.name}'s default avatar`} className={`${styles.personAvatar} ${getAvatarClass(person.gender)}`} role="img">
                    <PersonRoundedIcon aria-hidden="true" />
                  </div>
                )}
                <div className={styles.personCopy}>
                  <div className={styles.personHeading}>
                    <h3>{person.name}</h3>
                    {person.instagram && (
                      <a
                        aria-label={`Open ${person.name}'s Instagram profile`}
                        className={styles.instagramLink}
                        href={person.instagram}
                        rel="noreferrer"
                        target="_blank"
                        title="Open Instagram profile"
                      >
                        <InstagramIcon aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  {person.passion && (
                    <p>
                      {person.passion.length > 60 ? person.passion.slice(0, 60).trimEnd() : person.passion}
                      {person.passion.length > 60 && (
                        <span className={styles.passionMoreSuffix}>
                          ...
                          <button className={styles.moreButton} onClick={() => setExpandedPassion({ name: person.name, text: person.passion })} type="button">
                            More
                          </button>
                        </span>
                      )}
                    </p>
                  )}
                  {!selectedGroup.pinyoEnabled && (person.favoriteSongAudio || person.pinyoSound) && (
                    <div className={styles.personSongActions}>
                      <button className={styles.inlineActionButton} onClick={() => playUploadedAudio(person.favoriteSongAudio || person.pinyoSound)} type="button">Play audio clip</button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      {selectedGroup && <GroupWorkspace group={selectedGroup} key={selectedGroup.id} onGroupChanged={() => setGroupsReloadToken((current) => current + 1)} />}
      {isSpotlightOpen && selectedGroup && <Spotlight onExit={() => setIsSpotlightOpen(false)} people={selectedGroup.people.map((person) => ({ ...person, favoriteSongAudio: person.favoriteSongAudio || person.pinyoSound }))} />}
      {profileToView && (
        <div className={styles.profileBackdrop} onClick={() => setProfileToView(null)} role="presentation">
          <section aria-labelledby="full-profile-title" aria-modal="true" className={styles.personProfileDialog} onClick={(event) => event.stopPropagation()} role="dialog">
            <header className={styles.profileDialogHeader}>
              <h2 id="full-profile-title">Full profile</h2>
              <button aria-label="Close full profile" className={styles.secondaryButton} onClick={() => setProfileToView(null)} type="button">Close</button>
            </header>
            <div className={styles.fullProfileContent}>
              {profileToView.image ? (
                <Image alt={`${profileToView.name} profile`} className={styles.profileImage} height={104} src={profileToView.image} unoptimized width={104} />
              ) : (
                <div aria-label={`${profileToView.name} default avatar`} className={`${styles.personAvatar} ${getAvatarClass(profileToView.gender)}`} role="img">
                  <PersonRoundedIcon aria-hidden="true" />
                </div>
              )}
              <h3>{profileToView.name}</h3>
              {profileToView.gender && (
                <div className={styles.personAttributeRow}>
                  <span className={styles.personAttributeLabel}>Gender</span>
                  <span className={styles.gender}>{profileToView.gender}</span>
                </div>
              )}
              {profileToView.relationshipStatus && (
                <div className={styles.personAttributeRow}>
                  <span className={styles.personAttributeLabel}>Marital status</span>
                  <span className={styles.status}>{profileToView.relationshipStatus}</span>
                </div>
              )}
              {profileToView.passion && (
                <section className={styles.profilePassion}>
                  <h4>Passion</h4>
                  <p>{profileToView.passion}</p>
                </section>
              )}
              {(profileToView.favoriteSongAudio || profileToView.pinyoSound) && (
                <section className={styles.profilePassion}>
                  <h4>Audio clip</h4>
                  <div className={styles.personSongActions}>
                    {!selectedGroup?.pinyoEnabled && <button className={styles.inlineActionButton} onClick={() => playUploadedAudio(profileToView.favoriteSongAudio || profileToView.pinyoSound)} type="button">Play audio clip</button>}
                  </div>
                </section>
              )}
              {profileToView.instagram && (
                <a
                  aria-label={`Open ${getInstagramHandle(profileToView.instagram)} Instagram profile`}
                  className={styles.instagramLink}
                  href={profileToView.instagram}
                  rel="noreferrer"
                  target="_blank"
                >
                  <InstagramIcon aria-hidden="true" /> {getInstagramHandle(profileToView.instagram)}
                </a>
              )}
              {profileToView.linkedin && <a className={styles.socialTextLink} href={profileToView.linkedin} rel="noreferrer" target="_blank">LinkedIn profile</a>}
              {profileToView.contactEmail && <a className={styles.socialTextLink} href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(profileToView.contactEmail)}`} rel="noreferrer" target="_blank">Compose Gmail to {profileToView.contactEmail}</a>}
            </div>
          </section>
        </div>
      )}
      {deleteTarget && (
        <div className={styles.profileBackdrop} onClick={() => { setDeleteTarget(null); setDeleteReason(''); setDeleteError(''); }} role="presentation">
          <section aria-labelledby="delete-person-title" aria-modal="true" className={styles.deleteDialog} onClick={(event) => event.stopPropagation()} role="dialog">
            <h2 id="delete-person-title">Delete {deleteTarget.name}?</h2>
            <p>Tell us why you are removing this person from the plan group.</p>
            <label htmlFor="delete-person-reason">Reason for deleting</label>
            <textarea id="delete-person-reason" maxLength={250} onChange={(event) => setDeleteReason(event.target.value)} placeholder="Enter a reason" value={deleteReason} />
            {deleteError && <p className={styles.error} role="alert">{deleteError}</p>}
            <div className={styles.deleteActions}>
              <button className={styles.secondaryButton} onClick={() => { setDeleteTarget(null); setDeleteReason(''); setDeleteError(''); }} type="button">Cancel</button>
              <button className={styles.deleteButton} disabled={!deleteReason.trim()} onClick={confirmDeletePerson} type="button">Delete person</button>
            </div>
          </section>
        </div>
      )}
      {expandedPassion && (
        <div className={styles.passionBackdrop} onClick={() => setExpandedPassion(null)} role="presentation">
          <section aria-labelledby="passion-dialog-title" aria-modal="true" className={styles.passionDialog} onClick={(event) => event.stopPropagation()} role="dialog">
            <header className={styles.passionDialogHeader}>
              <h2 id="passion-dialog-title">Passion for {expandedPassion.name}</h2>
              <button aria-label="Close full passion description" onClick={() => setExpandedPassion(null)} type="button">Close</button>
            </header>
            <p>{expandedPassion.text}</p>
          </section>
        </div>
      )}
      <p className={styles.privacyNote}>Your groups are saved to your account. Only invited, active group members can see the shared plan and profiles.</p>
    </main>
  );
}
