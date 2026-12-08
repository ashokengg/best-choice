import { DEFAULT_AVAILABILITY } from "@/app/config/availability";

type DevelopmentAvailabilityCache = {
  availability: Record<string, boolean>;
};

const globalWithAvailability = globalThis as typeof globalThis & {
  developmentAvailability?: DevelopmentAvailabilityCache;
};

const cache = globalWithAvailability.developmentAvailability ?? (
  globalWithAvailability.developmentAvailability = {
    availability: { ...DEFAULT_AVAILABILITY },
  }
);

export function getDevelopmentAvailability() {
  return { ...cache.availability };
}

export function setDevelopmentAvailability(slug: string, isAvailable: boolean) {
  cache.availability = { ...cache.availability, [slug]: isAvailable };
  return getDevelopmentAvailability();
}
