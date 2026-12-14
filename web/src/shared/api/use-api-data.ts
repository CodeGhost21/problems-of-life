import { useCallback, useEffect, useRef, useState } from "react";
import type { ApiError, ApiResult } from "./api";

/** One request's state for a component: waiting, feature off on the server, failed, or the data. */
export type Loaded<T> = { kind: "loading" } | { kind: "off" } | { kind: "error"; error: ApiError } | { kind: "ready"; data: T };

/**
 * Runs `load` on mount and whenever `key` changes, and again on `reload()`. A 503 not_configured
 * becomes "off", so the caller can hide the feature without a word.
 */
export function useApiData<T>(load: () => Promise<ApiResult<T>>, key: string): [Loaded<T>, () => void] {
  const [state, setState] = useState<Loaded<T>>({ kind: "loading" });
  const [round, setRound] = useState(0);
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });

  useEffect(() => {
    let live = true;
    latest.current().then((result) => {
      if (!live) return;
      if (result.ok) setState({ kind: "ready", data: result.data });
      else if (result.error.kind === "not_configured") setState({ kind: "off" });
      else setState({ kind: "error", error: result.error });
    });
    return () => {
      live = false;
    };
  }, [key, round]);

  const reload = useCallback(() => setRound((n) => n + 1), []);
  return [state, reload];
}
