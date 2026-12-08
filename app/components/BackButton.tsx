'use client';

import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { usePathname, useRouter } from 'next/navigation';
import styles from './BackButton.module.css';

export default function BackButton() {
  const pathname = usePathname();
  const router = useRouter();

  if (pathname === '/') return null;

  const handleBack = () => {
    router.back();
  };

  return (
    <button
      aria-label="Go back"
      className={styles.backButton}
      onClick={handleBack}
      title="Go back"
      type="button"
    >
      <ArrowBackRoundedIcon aria-hidden="true" />
      <span>Back</span>
    </button>
  );
}
