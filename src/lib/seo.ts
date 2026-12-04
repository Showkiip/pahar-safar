export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function absoluteUrl(path: string) {
  return new URL(path, `${SITE_URL}/`).toString();
}

// Phase 1 covers one region; chips on the home page link into it.
export const DEFAULT_REGION_PATH = "pakistan/gilgit-baltistan";
