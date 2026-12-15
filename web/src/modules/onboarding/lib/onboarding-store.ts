import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persisted } from "@/shared/state";

interface OnboardingState {
  /** GitHub ids that have been through the flow (finished or skipped) in this browser. */
  seen: number[];
  /** Record that this account has been through the flow, so the dashboard stops sending it there. */
  markSeen: (id: number) => void;
}

/**
 * Whether this browser has shown the first-time flow to an account. Kept only as a convenience: the
 * worst a cleared store does is show the flow once more, and anyone can leave it with one click.
 */
export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      seen: [],
      markSeen: (id) => set((state) => (state.seen.includes(id) ? state : { seen: [...state.seen, id] })),
    }),
    persisted("onboarding", 1),
  ),
);
