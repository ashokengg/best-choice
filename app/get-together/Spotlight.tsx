'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import styles from './Spotlight.module.css';

type SpotlightPerson = { id: string; name: string; passion: string; image: string; favoriteSongAudio: string };

export default function Spotlight({ people, onExit }: { people: SpotlightPerson[]; onExit: () => void }) {
  const [index, setIndex] = useState(0);
  const [visibleWords, setVisibleWords] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [pulse, setPulse] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const frameRef = useRef<number | null>(null);
  const current = people[index];
  const words = useMemo(() => (current?.passion ?? '').trim().split(/\s+/).filter(Boolean), [current]);

  useEffect(() => {
    if (!playing || !current) return;
    if (visibleWords < words.length) {
      const timeout = window.setTimeout(() => setVisibleWords((value) => value + 1), 380);
      return () => window.clearTimeout(timeout);
    }
    const timeout = window.setTimeout(() => {
      setIndex((value) => (value + 1) % people.length);
      setVisibleWords(0);
    }, 3500);
    return () => window.clearTimeout(timeout);
  }, [playing, current, people.length, visibleWords, words.length]);

  useEffect(() => () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    audioRef.current?.pause();
    void contextRef.current?.close();
    document.documentElement.style.removeProperty('--spotlight-pulse');
  }, []);

  const move = (delta: number) => {
    if (!people.length) return;
    setIndex((value) => (value + delta + people.length) % people.length);
    setVisibleWords(0);
  };

  const stopMusic = () => {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    audioRef.current?.pause();
    audioRef.current = null;
    void contextRef.current?.close();
    contextRef.current = null;
    setPulse(0);
    setMusicPlaying(false);
  };

  useEffect(() => { stopMusic(); }, [current?.id]);

  const toggleMusic = async () => {
    if (musicPlaying) { stopMusic(); return; }
    if (!current?.favoriteSongAudio) return;
    try {
      const context = new AudioContext();
      const audio = new Audio(current.favoriteSongAudio);
      const analyser = context.createAnalyser();
      analyser.fftSize = 128;
      const source = context.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(context.destination);
      contextRef.current = context;
      audioRef.current = audio;
      const bins = new Uint8Array(analyser.frequencyBinCount);
      const animate = () => {
        analyser.getByteFrequencyData(bins);
        const lowFrequencies = bins.slice(0, Math.max(1, Math.floor(bins.length * .22)));
        const average = lowFrequencies.reduce((sum, value) => sum + value, 0) / lowFrequencies.length;
        setPulse(average / 255);
        frameRef.current = requestAnimationFrame(animate);
      };
      audio.onended = stopMusic;
      await audio.play();
      setMusicPlaying(true);
      animate();
    } catch {
      stopMusic();
    }
  };

  useEffect(() => {
    const closeWithEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onExit();
      if (event.key === 'ArrowRight') move(1);
      if (event.key === 'ArrowLeft') move(-1);
      if (event.code === 'Space') { event.preventDefault(); setPlaying((value) => !value); }
    };
    document.addEventListener('keydown', closeWithEscape);
    return () => document.removeEventListener('keydown', closeWithEscape);
  });

  if (!people.length) return null;

  return (
    <main className={styles.spotlight} style={{ '--spotlight-pulse': String(pulse) } as CSSProperties}>
      <button aria-label="Exit spotlight" className={styles.exit} onClick={onExit} type="button">× <span>Exit</span></button>
      <p className={styles.brand}>Together · Spotlight</p>
      <section aria-live="polite" className={styles.slide} key={current.id}>
        {current.image && <Image alt={`${current.name}'s profile`} className={styles.photo} height={180} src={current.image} unoptimized width={180} />}
        <p className={styles.counter}>{String(index + 1).padStart(2, '0')} / {String(people.length).padStart(2, '0')}</p>
        <h1>{current.name}</h1>
        <p className={styles.description}>{words.slice(0, visibleWords).join(' ')}{visibleWords < words.length && <span aria-hidden="true">▌</span>}</p>
      </section>
      <div className={styles.controls}>
        <button onClick={() => move(-1)} type="button">Previous</button>
        <button className={styles.mainControl} onClick={() => setPlaying((value) => !value)} type="button">{playing ? 'Pause' : 'Play'}</button>
        <button onClick={() => move(1)} type="button">Next</button>
        {current.favoriteSongAudio && <button onClick={toggleMusic} type="button">{musicPlaying ? 'Stop audio clip' : 'Play audio clip'}</button>}
        <button onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); }} type="button">Fullscreen</button>
      </div>
      <div aria-hidden="true" className={styles.orbit} />
    </main>
  );
}
