export const DEFAULT_ADMIN_EMAIL = 'asokengg98@gmail.com';

export function isValidEmail(email: unknown) {
  if (typeof email !== 'string') return false;
  const value = email.trim();
  return /^[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i.test(value);
}

export function isDefaultAdminEmail(email: unknown) {
  return typeof email === 'string'
    && email.trim().toLowerCase() === DEFAULT_ADMIN_EMAIL;
}

export function hasShopkeeperAccess(user: unknown) {
  if (!user || typeof user !== 'object') return false;
  const account = user as { email?: unknown; role?: unknown };
  return account.role === 'shopkeeper'
    || (account.role === 'admin' && isDefaultAdminEmail(account.email));
}
