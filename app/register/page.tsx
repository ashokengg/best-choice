'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@mui/material';
import { TEXT } from '../constants';
import { isValidEmail } from '../../lib/adminAccess';
import styles from './page.module.css';

export default function RegisterPage() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tel, setTel] = useState('');
  const [showPasswordRequirements, setShowPasswordRequirements] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const passwordRules = [
    { label: TEXT.auth.passwordRuleLength, valid: password.length >= 8 },
    { label: TEXT.auth.passwordRuleCase, valid: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: TEXT.auth.passwordRuleNumber, valid: /\d/.test(password) },
    { label: TEXT.auth.passwordRuleSpecial, valid: /[@$!%*?&]/.test(password) },
  ];
  const passwordStrength = passwordRules.filter((rule) => rule.valid).length;
  const completedFields = [firstName.trim(), lastName.trim(), tel, password].filter(Boolean).length;
  const canSubmit = Boolean(firstName.trim() && lastName.trim() && tel.trim() && password);
  const firstNameInvalid = submitted && !firstName.trim();
  const lastNameInvalid = submitted && !lastName.trim();
  const mobileInvalid = submitted && !/^[6-9]\d{9}$/.test(tel);
  const emailInvalid = submitted && Boolean(email.trim()) && !isValidEmail(email);
  const passwordInvalid = submitted && passwordStrength !== passwordRules.length;

  const handleRegister = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSubmitted(true);
    if (
      !firstName.trim()
      || !lastName.trim()
      || !/^[6-9]\d{9}$/.test(tel)
      || (email.trim() && !isValidEmail(email))
      || passwordStrength !== passwordRules.length
    ) {
      setShowPasswordRequirements(true);
      return;
    }

    setShowPasswordRequirements(false);
    setIsLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: tel,
          password,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        setError(result.error || TEXT.auth.unableToRegister);
        return;
      }

      setSuccess(true);
      setPassword('');
    } catch {
      setError(TEXT.auth.serverUnavailable);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className={styles.container}>
      <header className={styles.intro}>
        <p className={styles.eyebrow}>{TEXT.auth.registerEyebrow}</p>
        <h1 className={styles.title}>{TEXT.auth.registerTitle}</h1>
        <p className={styles.subtitle}>{TEXT.auth.registerSubtitle}</p>
      </header>

      {!success ? (
        <>
          <div
            aria-label={TEXT.auth.registrationProgress(completedFields)}
            className={styles.progress}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={4}
            aria-valuenow={completedFields}
          >
            <span style={{ width: `${(completedFields / 4) * 100}%` }} />
          </div>
          <form noValidate onSubmit={handleRegister} className={styles.form}>
            <label className={styles.requiredFieldLabel} htmlFor="register-first-name">
              {TEXT.auth.firstName}<span aria-hidden="true"> *</span>
            </label>
            <input
              id="register-first-name"
              autoComplete="given-name"
              type="text"
              placeholder={TEXT.auth.firstName}
              value={firstName}
              onChange={(event) => {
                setFirstName(event.target.value);
                setError('');
              }}
              className={`${styles.input} ${firstNameInvalid ? styles.inputInvalid : ''}`}
              maxLength={50}
              required
            />
            {firstNameInvalid && <p className={styles.fieldError}>Please enter your first name.</p>}
            <label className={styles.requiredFieldLabel} htmlFor="register-last-name">
              {TEXT.auth.lastName}<span aria-hidden="true"> *</span>
            </label>
            <input
              id="register-last-name"
              autoComplete="family-name"
              type="text"
              placeholder={TEXT.auth.lastName}
              value={lastName}
              onChange={(event) => {
                setLastName(event.target.value);
                setError('');
              }}
              className={`${styles.input} ${lastNameInvalid ? styles.inputInvalid : ''}`}
              maxLength={50}
              required
            />
            {lastNameInvalid && <p className={styles.fieldError}>Please enter your last name.</p>}
            <label className={styles.requiredFieldLabel} htmlFor="register-mobile">
              {TEXT.auth.mobileNumber}<span aria-hidden="true"> *</span>
            </label>
            <input
              id="register-mobile"
              autoComplete="tel"
              type="tel"
              inputMode="numeric"
              placeholder={TEXT.auth.mobileNumber}
              value={tel}
              onChange={(event) => {
                setTel(event.target.value.replace(/\D/g, '').slice(0, 10));
                setError('');
              }}
              className={`${styles.input} ${mobileInvalid ? styles.inputInvalid : ''}`}
              maxLength={10}
              pattern="[6-9][0-9]{9}"
              title={TEXT.auth.mobileNumberHint}
              required
            />
            {mobileInvalid && <p className={styles.fieldError}>Enter a valid 10-digit mobile number.</p>}
            <label className={styles.optionalFieldLabel} htmlFor="register-email">
              {TEXT.auth.email}
            </label>
            <input
              id="register-email"
              autoComplete="email"
              type="email"
              placeholder={TEXT.auth.email}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
              className={`${styles.input} ${emailInvalid ? styles.inputInvalid : ''}`}
            />
            {emailInvalid && <p className={styles.fieldError}>Enter a valid email address.</p>}
            <div className={styles.passwordField}>
              <label className={styles.requiredFieldLabel} htmlFor="register-password">
                {TEXT.auth.createPassword}<span aria-hidden="true"> *</span>
              </label>
              <div className={styles.passwordControl}>
                <input
                  id="register-password"
                  autoComplete="new-password"
                  type="password"
                  placeholder={TEXT.auth.createPassword}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError('');
                  }}
                  className={`${styles.input} ${passwordInvalid ? styles.inputInvalid : ''}`}
                  minLength={8}
                  required
                />
              </div>
            </div>
            {showPasswordRequirements && passwordStrength < passwordRules.length && (
              <div aria-live="polite" className={styles.passwordTooltip} role="status">
                <strong className={styles.tooltipTitle}>{TEXT.auth.passwordStrength}</strong>
                <ul className={styles.passwordRules}>
                  {passwordRules.map((rule) => (
                    <li className={rule.valid ? styles.ruleMet : styles.ruleUnmet} key={rule.label}>
                      <span aria-hidden="true">{rule.valid ? '✓' : '×'}</span>
                      {rule.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {error && <p role="alert" className={styles.error}>{error}</p>}
            {completedFields < 4 && (
              <p className={styles.requiredNote}><span aria-hidden="true">*</span> All these fields are mandatory</p>
            )}
            <Button
              type="submit"
              variant="contained"
              className={styles.submitButton}
              disabled={isLoading || !canSubmit}
              onClick={() => {
                if (passwordStrength !== passwordRules.length) {
                  setShowPasswordRequirements(true);
                }
              }}
            >
              {isLoading ? TEXT.auth.creatingAccount : TEXT.auth.createAccount}
            </Button>
            <div className={styles.formLinks}>
              <span>{TEXT.auth.alreadyHaveAccount}</span>
              <Link href="/login" onClick={(event) => {
                const next = new URLSearchParams(window.location.search).get('next');
                if (next) { event.preventDefault(); window.location.assign(`/login?next=${encodeURIComponent(next)}`); }
              }} className={styles.loginLink}>{TEXT.auth.login}</Link>
            </div>
          </form>
        </>
      ) : (
        <section className={styles.successPanel} role="status">
          <span aria-hidden="true" className={styles.successIcon}>✓</span>
          <p className={styles.success}>{TEXT.auth.accountCreated}</p>
          <Link className={styles.successLink} href="/login" onClick={(event) => {
            const next = new URLSearchParams(window.location.search).get('next');
            if (next) { event.preventDefault(); window.location.assign(`/login?next=${encodeURIComponent(next)}`); }
          }}>{TEXT.auth.login}</Link>
        </section>
      )}
    </main>
  );
}
