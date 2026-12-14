// Public surface of the sponsors module: plans and checkout, the live numbers, and the sponsor strip.
export { SiteNumbers } from "./components/SiteNumbers";
export { SponsorPlans } from "./components/SponsorPlans";
export { SponsorStrip } from "./components/SponsorStrip";
export { freeMonths, planPrice } from "./lib/pricing";
export { fetchSponsors, fetchStats, startSponsorCheckout } from "./lib/sponsors-api";
export type { Interval, Plan, SiteStats, Sponsor } from "./types";
