'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@mui/material';
import { TEXT } from '../constants';
import styles from './page.module.css';

export default function LoginPage() {
  const [input, setInput] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const identifier = input.trim();
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
  const isMobile = /^[6-9]\d{9}$/.test(identifier);
  const isValidInput = isEmail || isMobile;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      if (!isValidInput) {
        setError(TEXT.auth.invalidLoginInput);
        return;
      }

      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || TEXT.auth.unableToLogin);
        return;
      }
      const requestedPath = new URLSearchParams(window.location.search).get("next");
      let destination = "/";
      if (requestedPath) {
        try {
          const parsedDestination = new URL(requestedPath, window.location.origin);
          if (parsedDestination.origin === window.location.origin) {
            destination = `${parsedDestination.pathname}${parsedDestination.search}${parsedDestination.hash}`;
          }
        } catch {
          destination = "/";
        }
      }
      router.push(destination);
    } catch {
      setError(TEXT.auth.serverUnavailable);
    } finally {
      setIsLoading(false);
    }
  };



  return (
    <main className={styles.container}>
      <div className={styles.intro}>
        <p className={styles.subtitle}>{TEXT.auth.loginSubtitle}</p>
      </div>
      <form onSubmit={handleSubmit} className={styles.form}>
        <input
          autoComplete="username"
          type="text"
          placeholder={TEXT.auth.emailOrMobile}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className={styles.input}
          required
        />
        <input
          autoComplete="current-password"
          type="password"
          placeholder={TEXT.auth.password}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={styles.input}
          required
        />
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <Button
          type="submit"
          variant="contained"
          className={styles.submitButton}
          disabled={isLoading || !input || !password}
        >
          {isLoading ? TEXT.auth.loggingIn : TEXT.auth.login}
        </Button>

        <div className={styles.formLinks}>
          <Link href="/register" onClick={(event) => {
            const next = new URLSearchParams(window.location.search).get('next');
            if (next) { event.preventDefault(); window.location.assign(`/register?next=${encodeURIComponent(next)}`); }
          }} className={styles.registerLink}>
            {TEXT.auth.register}
          </Link>
          <Link href="/forgot-password" className={styles.forgot}>
            {TEXT.auth.forgotPassword}
          </Link>
        </div>
      </form>
    </main>
  );
}
