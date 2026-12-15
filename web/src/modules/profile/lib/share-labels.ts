import type { Dictionary } from "@/shared/i18n/dictionaries";

/** The share dialog's words, picked from the profile copy. */
export function shareLabels(copy: Dictionary["profile"]) {
  return {
    title: copy.shareDialogTitle,
    description: copy.shareDialogDescription,
    preview: copy.shareDialogPreview,
    characters: copy.shareCharacters,
    share: copy.sharePost,
    download: copy.shareDownload,
    copyImage: copy.shareCopyImage,
    copied: copy.shareCopied,
    failed: copy.shareCopyFailed,
    loading: copy.shareBannerLoading,
  };
}
