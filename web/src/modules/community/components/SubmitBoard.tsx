import type { Locale } from "@/shared/i18n/config";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { useSubmitActivity } from "../lib/top-submitters";
import { BoardSkeleton } from "./BoardSkeleton";
import { TopSubmitters } from "./TopSubmitters";

/** The people who earned points for submitting problems, not for solving them. */
export function SubmitBoard({ copy, locale }: { copy: Dictionary["submit"]; locale: Locale }) {
  const state = useSubmitActivity();
  if (state.kind === "loading") return <BoardSkeleton label={copy.loading} />;
  if (state.kind !== "ready") return null;
  return <TopSubmitters copy={copy.board} locale={locale} rows={state.data.topProblemSubmitters ?? []} />;
}
