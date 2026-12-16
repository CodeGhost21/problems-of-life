import { useState } from "react";
import type { Locale } from "@/shared/i18n/config";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { useWaitingStatements } from "../lib/community-table";
import { defaultBoardWindow, submittersIn, useSubmitActivity, type BoardWindow } from "../lib/top-submitters";
import { BoardSkeleton } from "./BoardSkeleton";
import { TopSubmitters } from "./TopSubmitters";

/** The people who earned points for submitting problems, not for solving them, over a time range. */
export function SubmitBoard({ copy, windowCopy, locale }: { copy: Dictionary["submit"]; windowCopy: Dictionary["community"]["window"]; locale: Locale }) {
  const [window, setWindow] = useState<BoardWindow>(defaultBoardWindow);
  const allTime = useSubmitActivity();
  const list = useWaitingStatements();
  const ready = window === "all" ? allTime.kind === "ready" : list.kind === "ready";
  if (!ready) return allTime.kind === "error" || list.kind === "error" ? null : <BoardSkeleton label={copy.loading} />;
  const rows = window === "all"
    ? (allTime.kind === "ready" ? allTime.data.topProblemSubmitters ?? [] : [])
    : submittersIn(list.kind === "ready" ? list.data : [], window);
  return <TopSubmitters copy={copy.board} locale={locale} rows={rows} empty={windowCopy.empty} time={{ window, onWindow: setWindow, copy: windowCopy }} />;
}
