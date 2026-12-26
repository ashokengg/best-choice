'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import styles from './MemoryRoller.module.css';

type MemoryMember = { id: string; name: string; description: string; image: string; favoriteSongAudio: string; sequence: number };
type Memory = { id: string; title: string; closingMessage: string; members: MemoryMember[]; endingSongPersonId: string | null; createdAt: string };

export default function MemoryRoller({ groupId }: { groupId: string }) {
  const [memory, setMemory] = useState<Memory | null>(null);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [visibleWords, setVisibleWords] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [songPlaying, setSongPlaying] = useState(false);
  const [supportChoice, setSupportChoice] = useState('');
  const words = useMemo(() => (memory?.members[index]?.description ?? '').trim().split(/\s+/).filter(Boolean), [memory, index]);
  const endingSong = memory?.members.find((member) => member.id === memory.endingSongPersonId)?.favoriteSongAudio ?? '';

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/get-together/groups/${groupId}/memory`, { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load this memory.');
        if (!cancelled) setMemory(result.memory);
      })
      .catch((loadError: unknown) => { if (!cancelled) setError(loadError instanceof Error ? loadError.message : 'Could not load this memory.'); });
    return () => { cancelled = true; };
  }, [groupId]);

  useEffect(() => {
    if (!playing || !memory || memory.members.length === 0) return;
    if (visibleWords < words.length) {
      const timer = window.setTimeout(() => setVisibleWords((current) => current + 1), 380);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % memory.members.length);
      setVisibleWords(0);
    }, 4600);
    return () => window.clearTimeout(timer);
  }, [playing, memory, visibleWords, words.length]);

  useEffect(() => {
    if (!endingSong) return;
    const audio = new Audio(endingSong);
    audio.loop = true;
    if (songPlaying) void audio.play().catch(() => setSongPlaying(false));
    return () => { audio.pause(); audio.currentTime = 0; };
  }, [endingSong, songPlaying]);

  const move = (delta: number) => {
    if (!memory?.members.length) return;
    setIndex((current) => (current + delta + memory.members.length) % memory.members.length);
    setVisibleWords(0);
  };

  const replay = () => { setIndex(0); setVisibleWords(0); setPlaying(true); };
  const member = memory?.members[index];

  return (
    <main className={styles.memoryPage}>
      <Link className={styles.backLink} href="/get-together">← Get Together</Link>
      {error ? <section className={styles.memoryError} role="alert"><h1>Memory unavailable</h1><p>{error}</p></section> : !memory ? <div aria-label="Loading group memory" className={styles.loading}>Preparing your memories…</div> : (
        <>
          <header className={styles.memoryHeader}><p>Our Memories</p><h1>{memory.title}</h1><span>A story made by everyone who joined.</span></header>
          {member ? (
            <section className={styles.memorySlide} aria-live="polite" key={member.id}>
              {member.image ? <Image alt={`${member.name}'s profile`} className={styles.memoryPhoto} height={150} src={member.image} unoptimized width={150} /> : <div className={styles.memoryInitial}>{member.name.slice(0, 1)}</div>}
              <p className={styles.sequenceLabel}>MEMBER {String(index + 1).padStart(2, '0')} / {String(memory.members.length).padStart(2, '0')}</p>
              <h2>{member.name}</h2>
              <p className={styles.memoryDescription}>{words.slice(0, visibleWords).join(' ')}{visibleWords < words.length && <span aria-hidden="true" className={styles.cursor}>▌</span>}</p>
            </section>
          ) : <section className={styles.emptyMemory}><h2>The group memory is ready</h2><p>This event closed before any profile cards were added.</p></section>}
          {memory.closingMessage && <p className={styles.closingMessage}>“{memory.closingMessage}”</p>}
          <div className={styles.memoryControls}>
            <button onClick={() => move(-1)} type="button">Previous</button>
            <button className={styles.primaryControl} onClick={() => setPlaying((value) => !value)} type="button">{playing ? 'Pause' : 'Continue'}</button>
            <button onClick={() => move(1)} type="button">Next</button>
            <button onClick={replay} type="button">Replay</button>
            {endingSong && <button onClick={() => setSongPlaying((value) => !value)} type="button">{songPlaying ? 'Pause audio clip' : 'Play ending audio clip'}</button>}
            <button onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); }} type="button">Fullscreen</button>
          </div>
          <section className={styles.supportPanel} aria-labelledby="memory-support-heading">
            <h2 id="memory-support-heading">Support the gathering</h2>
            <p>Tips and donations are currently unavailable. They can be enabled after a payment provider is configured; donations also need a verified orphanage.</p>
            <div className={styles.supportOptions}>
              {[100, 200, 500, 1000].map((amount) => <button aria-pressed={supportChoice === String(amount)} disabled key={amount} onClick={() => setSupportChoice(String(amount))} type="button">₹{amount}</button>)}
              <label className={styles.customTip}>Custom ₹<input aria-label="Custom tip amount" disabled inputMode="numeric" min="1" type="number" /></label>
              <button disabled type="button">Donate to an orphanage</button>
              <button aria-pressed={supportChoice === 'skip'} className={styles.skipSupport} onClick={() => setSupportChoice('skip')} type="button">{supportChoice === 'skip' ? 'Skipped' : 'Skip'}</button>
            </div>
          </section>
          <p className={styles.memoryFooter}>Saved {new Date(memory.createdAt).toLocaleDateString()}</p>
        </>
      )}
    </main>
  );
}
