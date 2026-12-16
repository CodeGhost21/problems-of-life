import { useState } from "react";
import { SubmitActivityDocument, useQuery } from "@/shared/graphql";
import type { Locale } from "@/shared/i18n/config";
import type { Dictionary } from "@/shared/i18n/dictionaries";
import { useNearViewport } from "../lib/near-viewport";
import { defaultBoardWindow, type BoardWindow } from "../lib/top-submitters";
import { BoardSkeleton } from "./BoardSkeleton";
import { TopSubmitters } from "./TopSubmitters";

/**
 * The people who earned points for submitting problems, not for solving them, over a time range. One
 * request (SubmitActivity) holds every range, asked once the board nears the viewport.
 */
export function SubmitBoard({ copy, windowCopy, locale }: { copy: Dictionary["submit"]; windowCopy: Dictionary["proposed"]["window"]; locale: Locale }) {
  const [window, setWindow] = useState<BoardWindow>(defaultBoardWindow);
  const [ref, near] = useNearViewport<HTMLDivElement>();
  const { state } = useQuery(SubmitActivityDocument, near ? {} : null, { ttl: "max-age" });
  let body = null;
  if (state.kind === "loading") body = <BoardSkeleton label={copy.loading} />;
  else if (state.kind === "ready") {
    const rows = { all: state.data.topProblemSubmitters, "24h": state.data.day, "7d": state.data.week }[window] ?? [];
    body = <TopSubmitters copy={copy.board} locale={locale} rows={rows} empty={windowCopy.empty} time={{ window, onWindow: setWindow, copy: windowCopy }} />;
  }
  return <div ref={ref}>{body}</div>;
}
