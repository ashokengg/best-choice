'use client';

import { useEffect, useState, type FormEvent } from 'react';
import styles from './GroupWorkspace.module.css';

type GroupStatus = 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
type Destination = {
  id: string; name: string; address: string; latitude: number | null; longitude: number | null;
  notes: string; suggestedBy: string; createdAt: string;
};
type Comment = { id: string; text: string; authorName: string; createdAt: string };
type Invitation = { id: string; createdAt: string; expiresAt: string; status: 'PENDING' | 'EXPIRED' };
type PinResult = { pinCode: string; summary: string; places: Array<{ name: string; address: string }>; sourceLabel: string; cached: boolean; accuracyNote: string };
type EmailJob = { id: string; email: string; name: string; status: 'PENDING' | 'PROCESSING' | 'SENT' | 'FAILED'; attemptCount: number; sentAt: string | null; lastError: string };
type Activity = { id: string; action: string; createdAt: string; metadata: Record<string, unknown> };
type WorkspaceGroup = {
  id: string; name: string; ownerId: string; eventDate: string | null; eventLocation: string; eventNotes: string;
  status: GroupStatus; onHoldReason: string; completedAt: string | null; closingMessage: string;
  isAdmin: boolean; memberCount: number; members: Array<{ id: string; name: string; email: string; role: string; isCreator: boolean; isCurrentUser: boolean; joinedAt: string | null }>;
  invitations: Invitation[]; pinyoEnabled: boolean; finalDestinationId: string | null; people: Array<{ pinyoSound: string; favoriteSongAudio: string }>;
  recentActivity: Activity[];
};

async function responseJson<T>(response: Response, fallback: string): Promise<T> {
  const result = await response.json().catch(() => null) as (T & { error?: string }) | null;
  if (!response.ok) throw new Error(result?.error || fallback);
  return result as T;
}

function mapsUrl(destination: Destination) {
  const query = destination.latitude !== null && destination.longitude !== null
    ? `${destination.latitude},${destination.longitude}`
    : destination.address;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export default function GroupWorkspace({ group, onGroupChanged }: { group: WorkspaceGroup; onGroupChanged: () => void }) {
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>(group.invitations);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [openCommentsId, setOpenCommentsId] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [destinationName, setDestinationName] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [destinationNotes, setDestinationNotes] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [pinResult, setPinResult] = useState<PinResult | null>(null);
  const [emailJobs, setEmailJobs] = useState<EmailJob[]>([]);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [holdReason, setHoldReason] = useState(group.onHoldReason);
  const [finalReason, setFinalReason] = useState('');
  const [closeMessage, setCloseMessage] = useState('');
  const [invitePath, setInvitePath] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [closing, setClosing] = useState(false);
  const finalDestination = destinations.find((destination) => destination.id === group.finalDestinationId);

  const loadDestinations = async () => {
    const response = await fetch(`/api/get-together/groups/${group.id}/destinations`, { cache: 'no-store' });
    const result = await responseJson<{ destinations: Destination[] }>(response, 'Could not load destination suggestions.');
    setDestinations(result.destinations);
  };

  const loadInvitations = async () => {
    if (!group.isAdmin) return;
    const response = await fetch(`/api/get-together/groups/${group.id}/invites`, { cache: 'no-store' });
    const result = await responseJson<{ invitations: Invitation[] }>(response, 'Could not load invitations.');
    setInvitations(result.invitations);
  };

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      fetch(`/api/get-together/groups/${group.id}/destinations`, { cache: 'no-store' }).then((response) => responseJson<{ destinations: Destination[] }>(response, 'Could not load destination suggestions.')),
      group.isAdmin
        ? fetch(`/api/get-together/groups/${group.id}/invites`, { cache: 'no-store' }).then((response) => responseJson<{ invitations: Invitation[] }>(response, 'Could not load invitations.'))
        : Promise.resolve({ invitations: group.invitations }),
    ]).then(([destinationResult, inviteResult]) => {
      if (cancelled) return;
      setDestinations(destinationResult.destinations);
      setInvitations(inviteResult.invitations);
    }).catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not load group tools.'); });
    return () => { cancelled = true; };
  }, [group.id, group.isAdmin, group.invitations]);

  useEffect(() => {
    if (!group.isAdmin || group.status !== 'COMPLETED') return;
    let cancelled = false;
    void fetch(`/api/get-together/groups/${group.id}/email-jobs`, { cache: 'no-store' })
      .then((response) => responseJson<{ configured: boolean; jobs: EmailJob[] }>(response, 'Could not load email status.'))
      .then((result) => { if (!cancelled) { setEmailConfigured(result.configured); setEmailJobs(result.jobs); } })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not load email status.'); });
    return () => { cancelled = true; };
  }, [group.id, group.isAdmin, group.status]);

  const addDestination = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy('destination'); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/destinations`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: destinationName, address: destinationAddress, notes: destinationNotes }),
      });
      const result = await responseJson<{ destination: Destination }>(response, 'Could not save this destination.');
      setDestinations((current) => [...current, result.destination]);
      setDestinationName(''); setDestinationAddress(''); setDestinationNotes('');
      setNotice('Destination suggestion added for the group.');
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not add the destination.'); }
    finally { setBusy(''); }
  };

  const toggleComments = async (destinationId: string) => {
    if (openCommentsId === destinationId) { setOpenCommentsId(''); return; }
    setOpenCommentsId(destinationId);
    if (comments[destinationId]) return;
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/destinations/${destinationId}/comments`, { cache: 'no-store' });
      const result = await responseJson<{ comments: Comment[] }>(response, 'Could not load comments.');
      setComments((current) => ({ ...current, [destinationId]: result.comments }));
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not load comments.'); }
  };

  const addComment = async (event: FormEvent<HTMLFormElement>, destinationId: string) => {
    event.preventDefault();
    const text = commentDrafts[destinationId]?.trim() ?? '';
    if (!text) return;
    setBusy(`comment:${destinationId}`); setError('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/destinations/${destinationId}/comments`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
      });
      const result = await responseJson<{ comment: Comment }>(response, 'Could not save this comment.');
      setComments((current) => ({ ...current, [destinationId]: [...(current[destinationId] ?? []), result.comment] }));
      setCommentDrafts((current) => ({ ...current, [destinationId]: '' }));
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not add this comment.'); }
    finally { setBusy(''); }
  };

  const setFinalDestination = async (destinationId: string) => {
    setBusy(`final:${destinationId}`); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/destinations/final`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destinationId, reason: finalReason }),
      });
      await responseJson(response, 'Could not choose this destination.');
      setFinalReason(''); setNotice('Final destination updated. The change was recorded in group activity.');
      onGroupChanged();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not choose this destination.'); }
    finally { setBusy(''); }
  };

  const changeStatus = async (status: 'ACTIVE' | 'ON_HOLD') => {
    setBusy('status'); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/status`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason: holdReason }),
      });
      await responseJson(response, 'Could not change the group status.');
      setNotice(status === 'ON_HOLD' ? 'Group placed on hold.' : 'Group is active again.');
      onGroupChanged();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not change group status.'); }
    finally { setBusy(''); }
  };

  const createInvitation = async () => {
    setBusy('invite'); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/invites`, { method: 'POST' });
      const result = await responseJson<{ invitation: Invitation; invitePath: string }>(response, 'Could not create an invite link.');
      setInvitations((current) => [result.invitation, ...current]);
      const url = `${window.location.origin}${result.invitePath}`;
      setInvitePath(url);
      try { await navigator.clipboard.writeText(url); setNotice('Invite link copied. It expires in seven days and can be used once.'); }
      catch { setNotice('Invite link created. Copy it from the field below.'); }
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not create an invite link.'); }
    finally { setBusy(''); }
  };

  const changeMemberRole = async (memberId: string, role: 'ADMIN' | 'MEMBER') => {
    setBusy(`role:${memberId}`); setError('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/members/${memberId}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }),
      });
      await responseJson(response, 'Could not update this member role.');
      onGroupChanged();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not update member role.'); }
    finally { setBusy(''); }
  };

  const removeMember = async (memberId: string, memberName: string, isLeaving: boolean) => {
    if (!window.confirm(isLeaving ? 'Leave this plan group?' : `Remove ${memberName} from this plan group?`)) return;
    setBusy(`member:${memberId}`); setError('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/members/${memberId}`, { method: 'DELETE' });
      await responseJson(response, 'Could not update group membership.');
      onGroupChanged();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not update membership.'); }
    finally { setBusy(''); }
  };

  const revokeInvitation = async (invitationId: string) => {
    setBusy(`revoke:${invitationId}`); setError('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/invites/${invitationId}`, { method: 'DELETE' });
      await responseJson(response, 'Could not revoke this invite.');
      await loadInvitations();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not revoke this invite.'); }
    finally { setBusy(''); }
  };

  const togglePinyo = async () => {
    setBusy('pinyo'); setError(''); setNotice('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/pinyo`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !group.pinyoEnabled }),
      });
      await responseJson(response, 'Could not update PINYO mode.');
      setNotice(group.pinyoEnabled ? 'PINYO mode disabled.' : 'PINYO mode enabled. Uploaded group sounds play as cards are hovered or focused.');
      onGroupChanged();
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not update PINYO mode.'); }
    finally { setBusy(''); }
  };

  const completeEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy('complete'); setError('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/complete`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ closingMessage: closeMessage }),
      });
      const result = await responseJson<{ memoryUrl: string }>(response, 'Could not complete this event.');
      window.location.assign(result.memoryUrl);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not complete this event.'); }
    finally { setBusy(''); }
  };

  const processEmailJobs = async () => {
    setBusy('email'); setError('');
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/email-jobs`, { method: 'POST' });
      const result = await responseJson<{ configured: boolean; sent: number }>(response, 'Could not process thank-you emails.');
      setEmailConfigured(result.configured);
      const listResponse = await fetch(`/api/get-together/groups/${group.id}/email-jobs`, { cache: 'no-store' });
      const list = await responseJson<{ configured: boolean; jobs: EmailJob[] }>(listResponse, 'Could not refresh email status.');
      setEmailJobs(list.jobs);
      setNotice(`${result.sent} thank-you email(s) sent.`);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not process email delivery.'); }
    finally { setBusy(''); }
  };

  const lookupPinCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy('pin'); setError(''); setPinResult(null);
    try {
      const response = await fetch(`/api/get-together/groups/${group.id}/pin-lookup`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pinCode }),
      });
      const result = await responseJson<{ result: PinResult }>(response, 'Could not look up this PIN code.');
      setPinResult(result.result);
    } catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Could not look up this PIN code.'); }
    finally { setBusy(''); }
  };

  const dateLabel = group.eventDate ? new Date(group.eventDate).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '';

  return (
    <section className={styles.workspace} aria-labelledby="group-workspace-heading">
      <div className={styles.workspaceHeading}>
        <div>
          <p className={styles.eyebrow}>Plan together</p>
          <h2 id="group-workspace-heading">Group tools</h2>
          <p className={styles.subheading}>{[dateLabel, group.eventLocation].filter(Boolean).join(' · ') || 'Share ideas, invite members, and settle the plan.'}</p>
          {group.eventNotes && <p className={styles.eventNotes}>{group.eventNotes}</p>}
        </div>
        {group.status === 'COMPLETED' && <a className={styles.memoryLink} href={`/get-together/memories/${group.id}`}>Our Memories</a>}
      </div>

      {group.isAdmin && group.status !== 'COMPLETED' && (
        <div className={styles.controlRow}>
          {group.status === 'ACTIVE' ? (
            <>
              <input aria-label="Reason for placing the group on hold" maxLength={250} onChange={(event) => setHoldReason(event.target.value)} placeholder="Optional hold reason" value={holdReason} />
              <button className={styles.secondaryButton} disabled={Boolean(busy)} onClick={() => changeStatus('ON_HOLD')} type="button">Place on hold</button>
            </>
          ) : (
            <button className={styles.secondaryButton} disabled={Boolean(busy)} onClick={() => changeStatus('ACTIVE')} type="button">Reactivate group</button>
          )}
          <button className={styles.dangerButton} disabled={Boolean(busy)} onClick={() => setClosing(true)} type="button">Complete event</button>
        </div>
      )}
      {group.status === 'ON_HOLD' && group.onHoldReason && <p className={styles.holdNote}>On hold: {group.onHoldReason}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {notice && <p className={styles.notice} role="status">{notice}</p>}

      <div className={styles.workspaceGrid}>
        <section className={styles.toolPanel} aria-labelledby="members-title">
          <div className={styles.panelHeader}><div><p className={styles.eyebrow}>Membership</p><h3 id="members-title">{group.memberCount} members</h3></div></div>
          <div className={styles.memberList}>
            {group.members.map((member) => (
              <div className={styles.memberRow} key={member.id}>
                <span className={styles.memberAvatar}>{member.name.trim().slice(0, 1).toUpperCase() || 'G'}</span>
                <span className={styles.memberDetails}><strong>{member.name}</strong>{member.email && <small>{member.email}</small>}</span>
                <span className={styles.roleBadge}>{member.role === 'ADMIN' ? 'Admin' : 'Member'}</span>
                {group.status === 'ACTIVE' && group.isAdmin && !member.isCreator && <button className={styles.memberAction} disabled={Boolean(busy)} onClick={() => changeMemberRole(member.id, member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN')} type="button">{member.role === 'ADMIN' ? 'Demote' : 'Make admin'}</button>}
                {group.status === 'ACTIVE' && ((group.isAdmin && !member.isCreator && !member.isCurrentUser) || member.isCurrentUser) && <button className={styles.memberAction} disabled={Boolean(busy)} onClick={() => removeMember(member.id, member.name, member.isCurrentUser)} type="button">{member.isCurrentUser ? 'Leave' : 'Remove'}</button>}
              </div>
            ))}
            {!group.members.length && <p className={styles.muted}>No member accounts have joined yet.</p>}
          </div>
          {group.isAdmin && group.status === 'ACTIVE' && (
            <div className={styles.inviteBlock}>
              <div className={styles.panelSubheading}><h4>Invite to this group</h4><button className={styles.smallButton} disabled={Boolean(busy)} onClick={createInvitation} type="button">Create link</button></div>
              {invitePath && <input aria-label="Invite link" className={styles.inviteUrl} onFocus={(event) => event.currentTarget.select()} readOnly value={invitePath} />}
              {invitations.map((invitation) => (
                <div className={styles.invitationRow} key={invitation.id}>
                  <span>{invitation.status === 'EXPIRED' ? 'Expired' : 'Pending'} · expires {new Date(invitation.expiresAt).toLocaleDateString()}</span>
                  {invitation.status === 'PENDING' && <button disabled={Boolean(busy)} onClick={() => revokeInvitation(invitation.id)} type="button">Revoke</button>}
                </div>
              ))}
            </div>
          )}
          {group.isAdmin && group.status === 'COMPLETED' && (
            <div className={styles.emailBlock}>
              <div className={styles.panelSubheading}><h4>Thank-you email delivery</h4><button className={styles.smallButton} disabled={!emailConfigured || busy === 'email' || !emailJobs.some((job) => job.status !== 'SENT')} onClick={processEmailJobs} type="button">{busy === 'email' ? 'Sending…' : 'Send or retry'}</button></div>
              {!emailConfigured && <p className={styles.muted}>Set SMTP_* and APP_URL to send the optional emails. Only profiles with an email address and explicit opt-in are queued.</p>}
              {emailConfigured && emailJobs.length === 0 && <p className={styles.muted}>No members opted in to receive an event thank-you email.</p>}
              {emailJobs.map((job) => <div className={styles.invitationRow} key={job.id}><span>{job.email}</span><span className={job.status === 'SENT' ? styles.sentStatus : styles.jobStatus}>{job.status === 'SENT' ? 'Sent' : job.status === 'PROCESSING' ? 'Sending' : job.status === 'FAILED' ? `Retry ${job.attemptCount}/5` : 'Queued'}</span></div>)}
            </div>
          )}
        </section>

        <section className={styles.toolPanel} aria-labelledby="destinations-title">
          <div className={styles.panelHeader}><div><p className={styles.eyebrow}>We are going here</p><h3 id="destinations-title">Destination ideas</h3></div><span className={styles.countPill}>{destinations.length} ideas</span></div>
          {finalDestination && <div className={styles.finalDestination}><span>Group’s final choice</span><strong>{finalDestination.name}</strong><small>{finalDestination.address}</small><a href={mapsUrl(finalDestination)} rel="noreferrer" target="_blank">Open in Google Maps</a></div>}
          <div className={styles.destinationList}>
            {destinations.map((destination) => (
              <article className={styles.destinationCard} key={destination.id}>
                <div className={styles.destinationHeader}><div><h4>{destination.name}</h4><p>{destination.address}</p></div>{group.finalDestinationId === destination.id && <span className={styles.finalPill}>Final</span>}</div>
                {destination.notes && <p className={styles.destinationNotes}>{destination.notes}</p>}
                <div className={styles.destinationActions}>
                  <a href={mapsUrl(destination)} rel="noreferrer" target="_blank">Directions</a>
                  <button onClick={() => toggleComments(destination.id)} type="button">{openCommentsId === destination.id ? 'Hide discussion' : `Discuss${comments[destination.id]?.length ? ` (${comments[destination.id].length})` : ''}`}</button>
                  {group.isAdmin && group.status === 'ACTIVE' && <button disabled={Boolean(busy)} onClick={() => setFinalDestination(destination.id)} type="button">{group.finalDestinationId === destination.id ? 'Selected' : 'Choose final'}</button>}
                </div>
                {openCommentsId === destination.id && (
                  <div className={styles.discussion}>
                    {(comments[destination.id] ?? []).map((comment) => <p className={styles.comment} key={comment.id}><strong>{comment.authorName} <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString()}</time></strong><span>{comment.text}</span></p>)}
                    {!comments[destination.id]?.length && <p className={styles.muted}>No comments yet.</p>}
                    {group.status === 'ACTIVE' && <form className={styles.commentForm} onSubmit={(event) => addComment(event, destination.id)}><input aria-label={`Comment on ${destination.name}`} maxLength={500} onChange={(event) => setCommentDrafts((current) => ({ ...current, [destination.id]: event.target.value }))} placeholder="Add to the discussion" value={commentDrafts[destination.id] ?? ''} /><button disabled={!commentDrafts[destination.id]?.trim() || busy === `comment:${destination.id}`} type="submit">Send</button></form>}
                  </div>
                )}
              </article>
            ))}
            {!destinations.length && <p className={styles.muted}>Add a place to start the group discussion.</p>}
          </div>
          {group.isAdmin && destinations.length > 0 && group.status === 'ACTIVE' && (
            <label className={styles.finalReasonLabel}>Decision note {group.finalDestinationId ? '(required when changing the choice)' : '(optional)'}
              <input maxLength={250} onChange={(event) => setFinalReason(event.target.value)} placeholder="Why this place works for the group" value={finalReason} />
            </label>
          )}
          {group.status === 'ACTIVE' && (
            <form className={styles.destinationForm} onSubmit={addDestination}>
              <h4>Suggest a place</h4>
              <input maxLength={120} onChange={(event) => setDestinationName(event.target.value)} placeholder="Place name" required value={destinationName} />
              <input maxLength={400} onChange={(event) => setDestinationAddress(event.target.value)} placeholder="Address or area" required value={destinationAddress} />
              <textarea maxLength={500} onChange={(event) => setDestinationNotes(event.target.value)} placeholder="Why should the group go here? (optional)" rows={2} value={destinationNotes} />
              <button className={styles.smallButton} disabled={busy === 'destination'} type="submit">{busy === 'destination' ? 'Adding…' : 'Add suggestion'}</button>
            </form>
          )}
          <form className={styles.pinLookupForm} onSubmit={lookupPinCode}>
            <h4>Explore an Indian PIN code</h4>
            <div className={styles.pinLookupRow}><input aria-label="Six-digit Indian PIN code" inputMode="numeric" maxLength={6} onChange={(event) => setPinCode(event.target.value.replace(/\D/g, '').slice(0, 6))} pattern="[1-9][0-9]{5}" placeholder="6-digit PIN code" required value={pinCode} /><button className={styles.smallButton} disabled={busy === 'pin' || group.status === 'COMPLETED'} type="submit">{busy === 'pin' ? 'Looking…' : 'Explore'}</button></div>
            {pinResult && <div className={styles.pinResult}><p>{pinResult.summary || `Places near ${pinResult.pinCode}`}</p><span>{pinResult.sourceLabel}{pinResult.cached ? ' · cached' : ''}</span>{pinResult.places.map((place) => <button className={styles.pinPlaceButton} key={`${place.name}:${place.address}`} onClick={() => { setDestinationName(place.name); setDestinationAddress(place.address); }} type="button"><strong>{place.name}</strong><small>{place.address} · Add as suggestion</small></button>)}<small className={styles.accuracyNote}>{pinResult.accuracyNote}</small></div>}
          </form>
        </section>

        <section className={styles.toolPanel} aria-labelledby="pinyo-title">
          <div className={styles.panelHeader}><div><p className={styles.eyebrow}>Group mode</p><h3 id="pinyo-title">PINYO</h3></div><span className={group.pinyoEnabled ? styles.enabledPill : styles.countPill}>{group.pinyoEnabled ? 'On' : 'Off'}</span></div>
          <p className={styles.muted}>PINYO activates when the group has at least 10 joined members and someone has added a short sound. Their uploaded sound plays when a profile card is hovered or focused.</p>
          <p className={styles.muted}>{group.people.filter((person) => person.pinyoSound || person.favoriteSongAudio).length} audio clips · {group.memberCount}/10 members</p>
          {group.isAdmin && group.status === 'ACTIVE' && group.memberCount >= 10 && <button className={styles.smallButton} disabled={busy === 'pinyo'} onClick={togglePinyo} type="button">{group.pinyoEnabled ? 'Disable PINYO' : 'Enable PINYO'}</button>}
          {group.status !== 'ACTIVE' && <p className={styles.muted}>PINYO can be used while the group is Active.</p>}
        </section>
      </div>
      {group.recentActivity.length > 0 && <details className={styles.activityPanel}><summary>Group activity</summary>{group.recentActivity.map((activity) => {
        const title = activity.action === 'DESTINATION_FINALIZED' ? 'Final destination selected' : activity.action === 'DESTINATION_CHANGED' ? 'Final destination changed' : activity.action === 'GROUP_STATUS_CHANGED' ? `Group status changed to ${String(activity.metadata.toStatus ?? '').replace('_', ' ')}` : activity.action === 'GROUP_COMPLETED' ? 'Event completed' : activity.action.replaceAll('_', ' ').toLowerCase();
        const reason = typeof activity.metadata.reason === 'string' ? activity.metadata.reason : '';
        return <div className={styles.activityRow} key={activity.id}><strong>{title}</strong><time dateTime={activity.createdAt}>{new Date(activity.createdAt).toLocaleString()}</time>{reason && <span>{reason}</span>}</div>;
      })}</details>}

      {group.isAdmin && group.status !== 'COMPLETED' && closing && (
        <div className={styles.modalBackdrop} onClick={() => setClosing(false)} role="presentation">
          <form className={styles.closeDialog} onClick={(event) => event.stopPropagation()} onSubmit={completeEvent}>
            <p className={styles.eyebrow}>Close event</p>
            <h3>Finish {group.name}?</h3>
            <p>Completing this event locks its profiles and creates the permanent Our Memories page for current group members.</p>
            <label>Closing message (optional)<textarea maxLength={1000} onChange={(event) => setCloseMessage(event.target.value)} rows={4} value={closeMessage} /></label>
            <div className={styles.dialogActions}><button className={styles.secondaryButton} onClick={() => setClosing(false)} type="button">Cancel</button><button className={styles.dangerButton} disabled={busy === 'complete'} type="submit">{busy === 'complete' ? 'Saving…' : 'Complete event'}</button></div>
          </form>
        </div>
      )}
    </section>
  );
}
