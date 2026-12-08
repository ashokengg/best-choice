'use client';
import Link from 'next/link'
import Image from 'next/image';
import "./globals.css";
import { usePathname, useRouter } from 'next/navigation';
import { Button, Menu, MenuItem } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import HandshakeOutlinedIcon from '@mui/icons-material/HandshakeOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import { useCallback, useEffect, useState } from 'react';
import { useFavorites } from './context/FavoritesContext';
import { useAvailability } from './context/AvailabilityContext';
import { useSearch } from './components/searchBar';
import SearchProductsModal from './components/SearchProductsModal';
import { SHOP_LOCATION } from './config/shop';
import { PRODUCTS } from './config/products';
import { DEFAULT_SPECIAL_ITEMS } from './config/specialItems';
import { TEXT } from './constants';
import styles from './Header.module.css';
import HomeRoundedIcon from '@mui/icons-material/HomeRounded';
import { isDefaultAdminEmail } from '../lib/adminAccess';

function Header() { 
const router = useRouter();
const pathname = usePathname();
const { searchTerm, setSearchTerm } = useSearch();
const { favoriteCount } = useFavorites();
const { isManagingAvailability, toggleAvailabilityManagement, availabilityError } = useAvailability();
const [isSignedIn, setIsSignedIn] = useState(false);
const [isShopkeeper, setIsShopkeeper] = useState(false);
const [isAdmin, setIsAdmin] = useState(false);
const [userName, setUserName] = useState('');
const [userEmail, setUserEmail] = useState('');
const [userPhone, setUserPhone] = useState('');
const [isProfileOpen, setIsProfileOpen] = useState(false);
const [profileFirstName, setProfileFirstName] = useState('');
const [profileLastName, setProfileLastName] = useState('');
const [profileEmail, setProfileEmail] = useState('');
const [profilePhone, setProfilePhone] = useState('');
const [profileBaseline, setProfileBaseline] = useState({ firstName: '', lastName: '', email: '', phone: '' });
const [profileError, setProfileError] = useState('');
const [isSavingProfile, setIsSavingProfile] = useState(false);
const [authError, setAuthError] = useState('');
const [accountMenuAnchor, setAccountMenuAnchor] = useState<HTMLElement | null>(null);
const [specialItems, setSpecialItems] = useState<string[]>(DEFAULT_SPECIAL_ITEMS);
const [specialItemsError, setSpecialItemsError] = useState('');
const [isGettingDirections, setIsGettingDirections] = useState(false);
const [directionsError, setDirectionsError] = useState('');
const closeProductSearch = useCallback(() => setSearchTerm(''), [setSearchTerm]);

useEffect(() => {
  if (pathname === '/') setSearchTerm('');
}, [pathname, setSearchTerm]);

const visibleSpecialItems = specialItems
  .map((slug) => PRODUCTS.find((product) => product.slug === slug))
  .filter((product) => product !== undefined);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me')
      .then(async (response) => {
        if (response.status === 401) {
            if (active) {
              setIsSignedIn(false);
              setIsShopkeeper(false);
              setIsAdmin(false);
              setUserName('');
              setUserEmail('');
              setUserPhone('');
            }
            return;
          }
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || TEXT.checkout.accountError);
          if (active) {
            setIsSignedIn(true);
            setIsShopkeeper(
              result.user?.role === 'shopkeeper'
              || (result.user?.role === 'admin' && isDefaultAdminEmail(result.user?.email)),
            );
            setIsAdmin(result.user?.role === 'admin');
            setUserName(typeof result.user?.name === 'string' ? result.user.name : '');
            setUserEmail(typeof result.user?.email === 'string' ? result.user.email : '');
            setUserPhone(typeof result.user?.phone === 'string' ? result.user.phone : '');
          }
      })
      .catch((error: unknown) => {
        console.error('Could not check signed-in status.', error);
        if (active) {
          setIsShopkeeper(false);
          setIsAdmin(false);
          setAuthError(TEXT.header.accountUnavailable);
        }
      });
    return () => { active = false; };
  }, [pathname]);

  useEffect(() => {
    let active = true;
    fetch('/api/special-items')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || TEXT.header.loadSpecialItemsError);
        if (!Array.isArray(result.items) || !result.items.every((slug: unknown) =>
          typeof slug === 'string' && PRODUCTS.some((product) => product.slug === slug),
        )) {
          throw new Error(TEXT.header.invalidSavedSpecialItems);
        }
        if (active) {
          setSpecialItems(result.items);
          setSpecialItemsError('');
        }
      })
      .catch((error: unknown) => {
        console.error('Could not load header special items.', error);
        if (active) setSpecialItemsError(error instanceof Error ? error.message : TEXT.header.loadSpecialItemsError);
      });
    return () => { active = false; };
  }, []);

  const openProfileEditor = () => {
    const nameParts = userName.trim().split(/\s+/).filter(Boolean);
    const firstName = nameParts.shift() || '';
    const lastName = nameParts.join(' ');
    setProfileFirstName(firstName);
    setProfileLastName(lastName);
    setProfileEmail(userEmail);
    setProfilePhone(userPhone);
    const baseline = {
      firstName,
      lastName,
      email: userEmail,
      phone: userPhone,
    };
    setProfileBaseline(baseline);
    setProfileError('');
    setAccountMenuAnchor(null);
    setIsProfileOpen(true);
  };

  const profileDirty =
    profileFirstName.trim() !== profileBaseline.firstName
    || profileLastName.trim() !== profileBaseline.lastName
    || profileEmail.trim().toLowerCase() !== profileBaseline.email.trim().toLowerCase()
    || profilePhone !== profileBaseline.phone;

  const saveProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProfileError('');

    if (!profileFirstName.trim() || !profileLastName.trim()) {
      setProfileError('First name and last name are required.');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(profilePhone)) {
      setProfileError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (profileEmail.trim() && !/^[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}$/i.test(profileEmail.trim())) {
      setProfileError('Enter a valid email address.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: profileFirstName.trim(),
          lastName: profileLastName.trim(),
          email: profileEmail.trim(),
          phone: profilePhone,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not update profile.');

      setUserName(result.user.name);
      setUserEmail(result.user.email || '');
      setUserPhone(result.user.phone);
      setProfileBaseline({
        firstName: result.user.firstName,
        lastName: result.user.lastName,
        email: result.user.email || '',
        phone: result.user.phone,
      });
      setIsProfileOpen(false);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not update profile.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAccountButton = async () => {
    if (!isSignedIn) {
      router.push('/login');
      return;
    }
    setAuthError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || TEXT.header.logoutError);
      setIsSignedIn(false);
      setIsShopkeeper(false);
      setIsAdmin(false);
      setUserName('');
      setUserEmail('');
      setUserPhone('');
      setAccountMenuAnchor(null);
      router.push('/login');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : TEXT.header.logoutError);
    }
  };

  const handleManageItemsClick = () => {
    if (!isManagingAvailability && window.location.pathname !== '/') {
      router.push('/');
    }
    toggleAvailabilityManagement();
  };

  const openShopDirections = () => {
    setDirectionsError('');

    const destination = `${SHOP_LOCATION.latitude},${SHOP_LOCATION.longitude}`;
    const destinationMapsUrl = new URL('https://www.google.com/maps/dir/');
    destinationMapsUrl.search = new URLSearchParams({
      api: '1',
      destination,
      travelmode: 'driving',
    }).toString();

    window.location.assign(destinationMapsUrl.toString());
    setIsGettingDirections(false);
  };



  return (
    <>
    <nav className="header">
      <div className="header-main">
        <div className="header-brand">
          <div className="header-logo-group">
            <Link href="/" className="header-logo-link" aria-label={TEXT.header.homeAria}>
              <Image
                src="/images/TiffinNest_logo6.svg.png"
                alt={TEXT.header.logoAlt}
                width={440}
                height={220}
                quality={100}
                sizes="(max-width: 560px) 130px, 150px"
                priority
                className="header-logo"
              />
            </Link>
          </div>
          <div className="header-welcome">
            <span>{TEXT.header.brand}</span>
            <span>{TEXT.header.brandSubtitle}</span>
          </div>
          <Link
            aria-label={TEXT.header.homeAria}
            className={styles.headerHomeLink}
            href="/"
            title="Home"
          >
            <HomeRoundedIcon aria-hidden="true" />
            <span>Home</span>
          </Link>
        </div>
        {pathname !== '/cart' && !pathname.startsWith('/cart/') && pathname !== '/checkout' && !pathname.startsWith('/checkout/') && (
          <input
            type="text"
            spellCheck={false}
            placeholder={TEXT.header.searchPlaceholder}
            className="search-input header-top-search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        )}
        <div className="header-actions">
          <div className="header-mobile-shortcuts">
            <div className={styles.mobileShortcutLeft}>
            {!isAdmin && !isShopkeeper && (
              <Link aria-label={TEXT.header.favoritesAria(favoriteCount)} className="header-favorites-link" href="/favorites">
                <FavoriteBorderIcon aria-hidden="true" />
                <span>{TEXT.header.favorites}</span>
                {favoriteCount > 0 && <span className="header-favorites-count">{favoriteCount}</span>}
              </Link>
            )}
            <button
              aria-label={TEXT.header.directions}
              className={styles.directionsButton}
              disabled={isGettingDirections}
              onClick={openShopDirections}
              title={TEXT.header.directions}
              type="button"
            >
              <span className={styles.directionsIcon}><MapOutlinedIcon aria-hidden="true" /></span>
              <span className={styles.directionsLabel}>Find Shop</span>
            </button>
            </div>
            <div className={styles.mobileShortcutRight}>
            <Link
              aria-current={pathname === '/about' ? 'page' : undefined}
              className={`header-mobile-about ${styles.headerMobileAbout}`}
              href="/about"
            >
              {TEXT.header.aboutUs}
            </Link>
            <Button
              type="button"
              aria-label={TEXT.header.accountMenu}
              aria-controls={accountMenuAnchor ? 'account-menu' : undefined}
              aria-haspopup="true"
              aria-expanded={accountMenuAnchor ? 'true' : undefined}
              onClick={(event) => setAccountMenuAnchor(event.currentTarget)}
              className={`header-mobile-menu ${styles.headerMobileMenu}`}
              title={TEXT.header.accountMenu}
            >
              <MenuIcon />
            </Button>
            </div>
          </div>
          <div className="header-account-actions">
            {availabilityError && <span role="alert" className="header-error header-availability-error">{availabilityError}</span>}
            {!isSignedIn ? (
              <Button
                onClick={handleAccountButton}
                className={`header-action-button ${styles.loginButton}`}
              >
                {TEXT.header.login}
              </Button>
            ) : (
              <span className={styles.signedInName}>{userName || TEXT.header.customer}</span>
            )}
            <Menu
              id="account-menu"
              anchorEl={accountMenuAnchor}
              open={Boolean(accountMenuAnchor)}
              onClose={() => setAccountMenuAnchor(null)}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
              <div className="account-menu-customer">
                <strong>{isSignedIn ? userName || TEXT.header.customer : TEXT.header.guest}</strong>
                {userEmail && <span>{userEmail}</span>}
                {userPhone && <span>{userPhone}</span>}
              </div>
              {isSignedIn && (
                <MenuItem onClick={openProfileEditor}>Edit Profile</MenuItem>
              )}
              <MenuItem
                onClick={() => {
                  setAccountMenuAnchor(null);
                  router.push('/orders');
                }}
              >
                {TEXT.header.orderHistory}
              </MenuItem>
              {isSignedIn && (
                <MenuItem
                  onClick={async () => {
                    setAccountMenuAnchor(null);
                    await handleAccountButton();
                  }}
                >
                  {TEXT.header.logout}
                </MenuItem>
              )}
              {isAdmin && (
                <MenuItem
                  onClick={() => {
                    setAccountMenuAnchor(null);
                    router.push('/admin');
                  }}
                >
                  {TEXT.admin.openDashboard}
                </MenuItem>
              )}
              {isShopkeeper && (
                <MenuItem
                  onClick={() => {
                    setAccountMenuAnchor(null);
                    router.push('/shopkeeper/settings');
                  }}
                >
                  {TEXT.header.shopSettings}
                </MenuItem>
              )}
            </Menu>
            {authError && <span role="alert" className="header-error header-session-error">{authError}</span>}
            {directionsError && <span role="alert" className="header-error header-session-error">{directionsError}</span>}
          </div>
        </div>
      </div>
      <div className="header-categories">
        <div className={`header-category-group ${styles.specialCategoryGroup}`}>
          <div className={styles.specialHeading}>
            <h3>{TEXT.header.specialItemsHeading}</h3>
          </div>
          <div className="header-category-links">
            {visibleSpecialItems.map((product) => (
              <Link className="snacks" href={`/${product.slug}`} key={product.slug}>
                {product.title.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
        <div className={styles.headerRightActions}>
          {isShopkeeper && pathname !== '/cart' && !pathname.startsWith('/cart/') && pathname !== '/checkout' && !pathname.startsWith('/checkout/') && (
            <Button
              type="button"
              aria-pressed={isManagingAvailability}
              onClick={handleManageItemsClick}
              className={`${styles.manageButton} ${isManagingAvailability ? styles.manageButtonActive : styles.manageButtonInactive}`}
            >
              {isManagingAvailability ? TEXT.header.done : TEXT.header.manageItems}
            </Button>
          )}
        <Link
          aria-current={pathname === '/about' ? 'page' : undefined}
          className={`snacks ${styles.aboutLink}`}
          href="/about"
        >
          {TEXT.header.aboutUs}
          <HandshakeOutlinedIcon aria-hidden="true" className={styles.aboutIcon} />
        </Link>
        <Button
          type="button"
          aria-label={TEXT.header.accountMenu}
          aria-controls={accountMenuAnchor ? 'account-menu' : undefined}
          aria-haspopup="true"
          aria-expanded={accountMenuAnchor ? 'true' : undefined}
          onClick={(event) => setAccountMenuAnchor(event.currentTarget)}
          className={`header-account-menu-button ${styles.accountButton}`}
          title={TEXT.header.accountMenu}
        >
          <MenuIcon />
        </Button>
        </div>
      </div>
    </nav>
    {isProfileOpen && (
      <div className={styles.profileBackdrop} role="presentation">
        <section aria-labelledby="edit-profile-title" aria-modal="true" className={styles.profileDialog} role="dialog">
          <header className={styles.profileDialogHeader}>
            <div>
              <p className={styles.profileEyebrow}>Account</p>
              <h2 id="edit-profile-title">Edit Profile</h2>
            </div>
            <button
              aria-label="Close profile editor"
              className={styles.profileClose}
              onClick={() => setIsProfileOpen(false)}
              type="button"
            >
              ×
            </button>
          </header>
          <form className={styles.profileForm} onSubmit={saveProfile} noValidate>
            <label htmlFor="profile-first-name">First name *</label>
            <input
              id="profile-first-name"
              className={styles.profileInput}
              maxLength={50}
              onChange={(event) => setProfileFirstName(event.target.value)}
              value={profileFirstName}
              required
            />
            <label htmlFor="profile-last-name">Last name *</label>
            <input
              id="profile-last-name"
              className={styles.profileInput}
              maxLength={50}
              onChange={(event) => setProfileLastName(event.target.value)}
              value={profileLastName}
              required
            />
            <label htmlFor="profile-email">Email</label>
            <input
              id="profile-email"
              className={styles.profileInput}
              onChange={(event) => setProfileEmail(event.target.value)}
              type="email"
              value={profileEmail}
            />
            <label htmlFor="profile-phone">Mobile number *</label>
            <input
              id="profile-phone"
              className={styles.profileInput}
              inputMode="numeric"
              maxLength={10}
              onChange={(event) => setProfilePhone(event.target.value.replace(/\D/g, '').slice(0, 10))}
              value={profilePhone}
              required
            />
            {profileError && <p className={styles.profileError} role="alert">{profileError}</p>}
            <div className={styles.profileActions}>
              <button
                className={styles.profileCancel}
                disabled={isSavingProfile}
                onClick={() => setIsProfileOpen(false)}
                type="button"
              >
                Cancel
              </button>
              <button className={styles.profileSave} disabled={isSavingProfile || !profileDirty} type="submit">
                {isSavingProfile ? 'Saving...' : 'Update profile'}
              </button>
            </div>
          </form>
        </section>
      </div>
    )}
    {pathname !== '/' && searchTerm.trim() && (
      <SearchProductsModal searchTerm={searchTerm} onClose={closeProductSearch} />
    )}
    </>
  )
}

export default Header