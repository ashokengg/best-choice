'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_SPECIAL_ITEMS, MAX_SPECIAL_ITEMS } from '../../config/specialItems';
import { PRODUCTS } from '../../config/products';
import { TEXT } from '../../constants';
import styles from './page.module.css';

export default function ShopkeeperSettingsPage() {
  const [specialItems, setSpecialItems] = useState<string[]>(DEFAULT_SPECIAL_ITEMS);
  const [specialItemsDraft, setSpecialItemsDraft] = useState<string[]>(DEFAULT_SPECIAL_ITEMS);
  const [festivalAnimationEnabled, setFestivalAnimationEnabled] = useState(false);
  const [baselineFestivalAnimationEnabled, setBaselineFestivalAnimationEnabled] = useState(false);
  const [baselineSpecialItems, setBaselineSpecialItems] = useState<string[]>(DEFAULT_SPECIAL_ITEMS);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;

    Promise.all([
      fetch('/api/special-items'),
      fetch('/api/festival-animation'),
    ])
      .then(async ([specialResponse, festivalResponse]) => {
        const [specialResult, festivalResult] = await Promise.all([
          specialResponse.json(),
          festivalResponse.json(),
        ]);

        if (!specialResponse.ok) throw new Error(specialResult.error || TEXT.header.loadSpecialItemsError);
        if (!festivalResponse.ok) throw new Error(festivalResult.error || TEXT.header.festivalAnimationLoadError);
        if (!Array.isArray(specialResult.items)) throw new Error(TEXT.header.invalidSavedSpecialItems);
        if (typeof festivalResult.enabled !== 'boolean') throw new Error(TEXT.header.festivalAnimationInvalidSetting);

        if (active) {
          setSpecialItems(specialResult.items);
          setSpecialItemsDraft(specialResult.items);
          setFestivalAnimationEnabled(festivalResult.enabled);
          setBaselineFestivalAnimationEnabled(festivalResult.enabled);
          setBaselineSpecialItems([...specialResult.items]);
        }
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Could not load settings.');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => { active = false; };
  }, []);

  const specialItemsDirty =
    specialItemsDraft.length !== baselineSpecialItems.length
    || specialItemsDraft.some((slug) => !baselineSpecialItems.includes(slug))
    || baselineSpecialItems.some((slug) => !specialItemsDraft.includes(slug));
  const settingsDirty = festivalAnimationEnabled !== baselineFestivalAnimationEnabled || specialItemsDirty;

  const toggleSpecialItem = (slug: string) => {
    setSpecialItemsDraft((current) => {
      if (current.includes(slug)) return current.filter((itemSlug) => itemSlug !== slug);
      if (current.length >= MAX_SPECIAL_ITEMS) return current;
      return [...current, slug];
    });
  };

  const saveSettings = async () => {
    setIsSaving(true);
    setError('');
    setMessage('');

    try {
      const [specialResponse, festivalResponse] = await Promise.all([
        fetch('/api/special-items', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: specialItemsDraft }),
        }),
        fetch('/api/festival-animation', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: festivalAnimationEnabled }),
        }),
      ]);

      const [specialResult, festivalResult] = await Promise.all([
        specialResponse.json(),
        festivalResponse.json(),
      ]);

      if (!specialResponse.ok) throw new Error(specialResult.error || TEXT.header.saveSpecialItemsError);
      if (!festivalResponse.ok) throw new Error(festivalResult.error || TEXT.header.festivalAnimationUpdateError);

      setSpecialItems(specialResult.items);
      setSpecialItemsDraft(specialResult.items);
      setFestivalAnimationEnabled(festivalResult.enabled);
      setBaselineFestivalAnimationEnabled(festivalResult.enabled);
      setBaselineSpecialItems([...specialResult.items]);
      window.dispatchEvent(new CustomEvent('festival-animation-change', { detail: festivalResult.enabled }));
      setMessage('Shop settings updated.');
    } catch (saveError: unknown) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save settings.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <main className={styles.page}><p className={styles.status}>Loading shop settings...</p></main>;
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Shopkeeper</p>
        <h1>Shop Settings</h1>
        <p>Manage festival display and highlighted menu items.</p>
      </header>

      {error && <p className={styles.error} role="alert">{error}</p>}
      {message && <p className={styles.success} role="status">{message}</p>}

      <section className={styles.section}>
        <div>
          <h2>Festival animation</h2>
          <p>Show or hide the Makar Sankranti celebration animation.</p>
        </div>
        <button
          aria-pressed={festivalAnimationEnabled}
          className={`${styles.toggle} ${festivalAnimationEnabled ? styles.toggleActive : ''}`}
          onClick={() => setFestivalAnimationEnabled((current) => !current)}
          type="button"
        >
          <span />
          {festivalAnimationEnabled ? 'On' : 'Off'}
        </button>
      </section>

      <section className={styles.section}>
        <div>
          <h2>Special items</h2>
          <p>Select up to {MAX_SPECIAL_ITEMS} items for the header.</p>
          <span className={styles.count}>{specialItemsDraft.length}/{MAX_SPECIAL_ITEMS} selected</span>
        </div>
        <div className={styles.options}>
          {PRODUCTS.map((product) => (
            <label className={styles.option} key={product.slug}>
              <input
                checked={specialItemsDraft.includes(product.slug)}
                disabled={!specialItemsDraft.includes(product.slug) && specialItemsDraft.length >= MAX_SPECIAL_ITEMS}
                onChange={() => toggleSpecialItem(product.slug)}
                type="checkbox"
              />
              <span>{product.title}</span>
            </label>
          ))}
        </div>
      </section>

      <div className={styles.actions}>
        <button
          className={styles.resetButton}
          disabled={isSaving || !settingsDirty}
          onClick={() => {
            setSpecialItemsDraft([...baselineSpecialItems]);
            setFestivalAnimationEnabled(baselineFestivalAnimationEnabled);
            setError('');
            setMessage('');
          }}
          type="button"
        >
          Reset
        </button>
        <button className={styles.saveButton} disabled={isSaving || !settingsDirty} onClick={saveSettings} type="button">
          {isSaving ? 'Saving...' : 'Save settings'}
        </button>
      </div>
    </main>
  );
}
