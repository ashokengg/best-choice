'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

type InviteDetails = { id: string; name: string; status: string; eventDate: string | null; eventLocation: string };

export default function GetTogetherInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params.token;
  const [group, setGroup] = useState<InviteDetails | null>(null);
  const [alreadyMember, setAlreadyMember] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/get-together/invites/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'This invitation is no longer available.');
        if (!cancelled) {
          setGroup(result.group);
          setAlreadyMember(Boolean(result.alreadyMember));
        }
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not open this invitation.'); });
    return () => { cancelled = true; };
  }, [token]);

  const joinGroup = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/get-together/invites/${encodeURIComponent(token)}`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          router.push(`/login?next=${encodeURIComponent(`/get-together/invite/${token}`)}`);
          return;
        }
        throw new Error(result.error || 'Could not join this plan group.');
      }
      router.push(`/get-together?group=${encodeURIComponent(result.groupId)}`);
      router.refresh();
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : 'Could not join this plan group.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main style={{ minHeight: '65vh', display: 'grid', placeItems: 'center', padding: 24, background: 'radial-gradient(circle at top, #edf5e9, #fbfaf5 58%)' }}>
      <section style={{ width: 'min(520px, 100%)', padding: 28, border: '1px solid #dce8da', borderRadius: 24, background: '#fff', boxShadow: '0 18px 50px rgba(39, 76, 48, .12)' }}>
        <p style={{ margin: '0 0 8px', color: '#738575', fontSize: 12, fontWeight: 800, letterSpacing: '.12em', textTransform: 'uppercase' }}>Get Together invitation</p>
        <h1 style={{ margin: '0 0 10px', color: '#204e33', fontSize: 'clamp(1.5rem, 4vw, 2rem)' }}>{group ? `Join ${group.name}` : 'You’re invited'}</h1>
        {group && <p style={{ margin: '0 0 18px', color: '#617264', lineHeight: 1.6 }}>{group.eventLocation ? `Meet at ${group.eventLocation}. ` : ''}Join the group to see its people, share destination ideas, and plan together.</p>}
        {error && <p role="alert" style={{ color: '#9e352e', lineHeight: 1.5 }}>{error}</p>}
        {alreadyMember ? (
          <p role="status" style={{ color: '#2c7043' }}>You’re already a member of this group. <Link href="/get-together">Open Get Together</Link></p>
        ) : (
          <button disabled={!group || busy} onClick={joinGroup} style={{ minHeight: 46, padding: '0 18px', border: 0, borderRadius: 12, background: '#2f7b49', color: '#fff', cursor: 'pointer', font: 'inherit', fontWeight: 800 }} type="button">
            {busy ? 'Joining…' : 'Join this group'}
          </button>
        )}
      </section>
    </main>
  );
}
