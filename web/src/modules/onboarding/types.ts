/** The steps of the first-time flow, in order. Each is a value of ?step= on /welcome. */
export const onboardingSteps = ["welcome", "agent", "wallet", "start"] as const;
export type OnboardingStep = (typeof onboardingSteps)[number];
