"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import TranslateIcon from "@mui/icons-material/Translate";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import { TEXT } from "../constants";
import styles from "./TopBanner.module.css";

export default function TopBanner() {
  const pathname = usePathname();
  const [isTelugu, setIsTelugu] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const isGetTogetherPage =
    pathname === "/get-together" || pathname.startsWith("/get-together/");
  if (isDismissed || isGetTogetherPage) return null;

  const title = isTelugu ? TEXT.banner.titleTe : TEXT.banner.titleEn;
  const message = isTelugu ? TEXT.banner.messageTe : TEXT.banner.messageEn;

  return (
    <aside
      aria-label={TEXT.banner.regionLabel}
      className={`${styles.banner} ${isTelugu ? styles.bannerTelugu : ""}`}
      lang={isTelugu ? "te" : "en"}
    >
      <div className={styles.inner}>
        <div className={styles.content}>
          <strong className={styles.title}>{title}</strong>
          <p className={styles.message}>{message}</p>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.translateButton}
            aria-pressed={isTelugu}
            onClick={() => setIsTelugu((previous) => !previous)}
          >
            <TranslateIcon aria-hidden="true" />
            <span>
              {isTelugu
                ? TEXT.banner.translateToEnglish
                : TEXT.banner.translateToTelugu}
            </span>
          </button>
          <button
            type="button"
            className={styles.dismissButton}
            aria-label={TEXT.banner.dismiss}
            title={TEXT.banner.dismiss}
            onClick={() => setIsDismissed(true)}
          >
            <CloseRoundedIcon aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
