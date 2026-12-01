import type { Address, Hash } from "viem";
import type { Fields, Group } from "@/lib/ai-setup/blueprint";

// Review progress lives in sessionStorage, keyed by the plan link, so a reload or a
// mobile wallet round-trip keeps it. The logo has its own key so edits don't re-save it.
export type Progress = {
  fields?: Fields;
  date?: string;
  time?: string;
  confirmed?: Partial<Record<Group, string>>;
  tokenChecked?: boolean;
};

/** What the chain already has, so a reload never sends the same transaction twice. */
export type SignProgress = {
  /** Launchpad: `key` is the name|symbol|supply the token was sent with; an edit to those makes a new token. */
  token?: { key: string; hash: Hash; address?: Address };
  create?: { hash: Hash };
};

const MAX_LOGO_BYTES = 1024 * 1024;
const TOO_BIG = "too-big";
const key = (hash: string) => `ai-launch:${hash}`;
const logoKey = (hash: string) => `${key(hash)}:logo`;
const signKey = (hash: string) => `${key(hash)}:sign`;

const write = (k: string, value: string) => {
  try {
    sessionStorage.setItem(k, value);
    return true;
  } catch {
    return false; // storage full or blocked
  }
};

const read = (k: string) => {
  try {
    return JSON.parse(sessionStorage.getItem(k) ?? "{}");
  } catch {
    return {};
  }
};

export const loadProgress = (hash: string): Progress => read(key(hash));
export const saveProgress = (hash: string, progress: Progress) => write(key(hash), JSON.stringify(progress));
export const loadSign = (hash: string): SignProgress => read(signKey(hash));
export const saveSign = (hash: string, sign: SignProgress) => write(signKey(hash), JSON.stringify(sign));

/** A data URL, "lost" when the logo was too big to keep, or null. */
export const loadLogo = (hash: string) => {
  const v = sessionStorage.getItem(logoKey(hash));
  return v === TOO_BIG ? "lost" : v;
};

export const saveLogo = (hash: string, file: File) => {
  if (file.size > MAX_LOGO_BYTES) return write(logoKey(hash), TOO_BIG);
  const reader = new FileReader();
  reader.onload = () => write(logoKey(hash), reader.result as string) || write(logoKey(hash), TOO_BIG);
  reader.readAsDataURL(file);
};

export const clearProgress = (hash: string) => {
  sessionStorage.removeItem(key(hash));
  sessionStorage.removeItem(logoKey(hash));
  sessionStorage.removeItem(signKey(hash));
};

// A live plan is remembered in localStorage so reopening its link in any tab never offers to sign it again.
// ponytail: per browser only; checking the chain for this plan would need the plan stored on-chain
const liveKey = (hash: string) => `ai-launch:live:${hash}`;
export const loadLive = (hash: string) => localStorage.getItem(liveKey(hash)) as Address | null;
export const markLive = (hash: string, distributor: Address) => {
  try {
    localStorage.setItem(liveKey(hash), distributor);
  } catch {}
  clearProgress(hash);
};
