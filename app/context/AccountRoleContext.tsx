'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isDefaultAdminEmail } from '../../lib/adminAccess';

type AccountRole = 'customer' | 'shopkeeper' | 'admin' | null;

type AccountRoleContextType = {
  role: AccountRole;
  isPrivileged: boolean;
  canUseFavorites: boolean;
  isLoading: boolean;
};

const AccountRoleContext = createContext<AccountRoleContextType | undefined>(undefined);

export function AccountRoleProvider({ children }: { children: ReactNode }) {
  const [role, setRole] = useState<AccountRole>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          setRole(null);
          return;
        }
        const result = await response.json();
        if (!response.ok) {
          setRole(null);
          return;
        }
        const accountRole = result.user?.role;
        setRole(
          accountRole === 'shopkeeper'
          || (accountRole === 'admin' && isDefaultAdminEmail(result.user?.email))
            ? accountRole === 'shopkeeper' ? 'shopkeeper' : 'admin'
            : accountRole === 'admin' ? 'admin' : 'customer',
        );
      })
      .catch(() => {
        if (active) setRole(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  const isPrivileged = role === 'admin' || role === 'shopkeeper';
  const canUseFavorites = !isLoading && !isPrivileged;

  return (
    <AccountRoleContext.Provider value={{ role, isPrivileged, canUseFavorites, isLoading }}>
      {children}
    </AccountRoleContext.Provider>
  );
}

export function useAccountRole() {
  const context = useContext(AccountRoleContext);
  if (!context) throw new Error('useAccountRole must be used within AccountRoleProvider');
  return context;
}
