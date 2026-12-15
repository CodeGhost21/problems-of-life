// Public surface of the profile module: a person's page, trophies and badges, and sharing them on X.
import { localePath } from "@/shared/i18n";
export { AchievementIcon } from "./components/AchievementIcon";
export { ProfileSkeleton } from "./components/ProfileSkeleton";
export { ProfileView } from "./components/ProfileView";
export { orderAchievements, profileFromGraph, roman, shareUrl, useProfile, xIntent } from "./lib/profile";
export { achievementIds, type Achievement, type AchievementId, type Profile } from "./types";

/** A person's profile page on the site. */
export const profileHref = (locale: string, handle: string): string => localePath(locale, `/u/${encodeURIComponent(handle)}`);
