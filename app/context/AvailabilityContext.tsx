'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { DEFAULT_AVAILABILITY } from '../config/availability';
import { TEXT } from '../constants';
import { hasShopkeeperAccess } from '../../lib/adminAccess';

type AvailabilityContextType = {
  isAvailable: (slug: string) => boolean;
  toggleAvailability: (slug: string) => Promise<void>;
  isManagingAvailability: boolean;
  toggleAvailabilityManagement: () => Promise<void>;
  availabilityError: string;
};

const AvailabilityContext = createContext<AvailabilityContextType | undefined>(undefined);

export function AvailabilityProvider({ children }: { children: ReactNode }) {
  const [availability, setAvailability] = useState(DEFAULT_AVAILABILITY);
  const [isManagingAvailability, setIsManagingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/availability')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) return;
        if (active) setAvailability({ ...DEFAULT_AVAILABILITY, ...result.availability });
      })
      .catch(() => {
        console.warn('Could not reach the availability API; using default availability.');
      });
    return () => { active = false; };
  }, []);

  const toggleAvailability = useCallback(async (slug: string) => {
    if (!(slug in DEFAULT_AVAILABILITY)) return;
    setAvailabilityError('');
    try {
      const response = await fetch('/api/availability', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, isAvailable: !availability[slug] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || TEXT.availability.updateError);
      setAvailability({ ...DEFAULT_AVAILABILITY, ...result.availability });
    } catch (error) {
      console.error('Could not update item availability.', error);
      setAvailabilityError(error instanceof Error ? error.message : TEXT.availability.updateFallback);
    }
  }, [availability]);

  const toggleAvailabilityManagement = useCallback(async () => {
    setAvailabilityError('');
    if (isManagingAvailability) {
      setIsManagingAvailability(false);
      return;
    }

    try {
      const response = await fetch('/api/auth/me');
      const result = await response.json();
      if (response.status === 401) {
        setAvailabilityError(TEXT.availability.loginToManage);
        return;
      }
      if (response.status === 403 || (response.ok && !hasShopkeeperAccess(result.user))) {
        setAvailabilityError(TEXT.availability.accessRequiredToManage);
        return;
      }
      if (!response.ok) throw new Error(result.error || TEXT.availability.verifyAccess);
      setIsManagingAvailability(true);
    } catch (error) {
      setAvailabilityError(error instanceof Error ? error.message : TEXT.availability.verifyAccess);
    }
  }, [isManagingAvailability]);

  const isAvailable = useCallback(
    (slug: string) => availability[slug] ?? false,
    [availability],
  );

  return (
    <AvailabilityContext.Provider
      value={{
        isAvailable,
        toggleAvailability,
        isManagingAvailability,
        toggleAvailabilityManagement,
        availabilityError,
      }}
    >
      {children}
    </AvailabilityContext.Provider>
  );
}

export function useAvailability() {
  const context = useContext(AvailabilityContext);
  if (!context) throw new Error('useAvailability must be used within an AvailabilityProvider');
  return context;
}
