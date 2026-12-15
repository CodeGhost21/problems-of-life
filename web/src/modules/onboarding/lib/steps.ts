import { onboardingSteps, type OnboardingStep } from "../types";

/** The step a ?step= value names; the first one for anything else. */
export function stepFromParam(value: string | null): OnboardingStep {
  return (onboardingSteps as readonly string[]).includes(value ?? "") ? (value as OnboardingStep) : onboardingSteps[0];
}

/** The step after this one, or null at the end. */
export function nextStep(step: OnboardingStep): OnboardingStep | null {
  return onboardingSteps[onboardingSteps.indexOf(step) + 1] ?? null;
}

/** The step before this one, or null at the start. */
export function previousStep(step: OnboardingStep): OnboardingStep | null {
  return onboardingSteps[onboardingSteps.indexOf(step) - 1] ?? null;
}
