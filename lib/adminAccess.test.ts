import {
  DEFAULT_ADMIN_EMAIL,
  hasShopkeeperAccess,
  isDefaultAdminEmail,
  isValidEmail,
} from './adminAccess';

describe('lib/adminAccess', () => {
  describe('isValidEmail', () => {
    it.each([
      'user@example.com',
      'USER@Example.co.in',
      'first.last+tag@sub-domain.example.org',
    ])('accepts %s', (email) => {
      expect(isValidEmail(email)).toBe(true);
    });

    it.each([
      '',
      'plainaddress',
      'user@',
      '@example.com',
      'user@example',
      'user@.com',
      'user@example.c',
      'user name@example.com',
    ])('rejects %s', (email) => {
      expect(isValidEmail(email)).toBe(false);
    });

    it('trims whitespace before validating', () => {
      expect(isValidEmail('  user@example.com  ')).toBe(true);
    });

    it('rejects non-string values', () => {
      expect(isValidEmail(null)).toBe(false);
      expect(isValidEmail(undefined)).toBe(false);
      expect(isValidEmail(123)).toBe(false);
      expect(isValidEmail({})).toBe(false);
    });
  });

  describe('isDefaultAdminEmail', () => {
    it('matches the default admin email case-insensitively and trimmed', () => {
      expect(isDefaultAdminEmail(DEFAULT_ADMIN_EMAIL)).toBe(true);
      expect(isDefaultAdminEmail(`  ${DEFAULT_ADMIN_EMAIL.toUpperCase()}  `)).toBe(true);
    });

    it('rejects other values', () => {
      expect(isDefaultAdminEmail('other@example.com')).toBe(false);
      expect(isDefaultAdminEmail(null)).toBe(false);
      expect(isDefaultAdminEmail(undefined)).toBe(false);
      expect(isDefaultAdminEmail(42)).toBe(false);
    });
  });

  describe('hasShopkeeperAccess', () => {
    it('grants access to shopkeeper role', () => {
      expect(hasShopkeeperAccess({ role: 'shopkeeper', email: 'any@example.com' })).toBe(true);
    });

    it('grants access to the default admin account', () => {
      expect(
        hasShopkeeperAccess({ role: 'admin', email: DEFAULT_ADMIN_EMAIL }),
      ).toBe(true);
    });

    it('denies other admin accounts', () => {
      expect(hasShopkeeperAccess({ role: 'admin', email: 'someone@example.com' })).toBe(false);
    });

    it('denies customers and invalid input', () => {
      expect(hasShopkeeperAccess({ role: 'customer' })).toBe(false);
      expect(hasShopkeeperAccess(null)).toBe(false);
      expect(hasShopkeeperAccess(undefined)).toBe(false);
      expect(hasShopkeeperAccess('shopkeeper')).toBe(false);
      expect(hasShopkeeperAccess({})).toBe(false);
    });
  });
});
