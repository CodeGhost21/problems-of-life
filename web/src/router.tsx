import { createBrowserRouter, Navigate, useParams } from "react-router";
import { negotiateLocale } from "@/shared/i18n";
import ErrorPage from "./routes/ErrorPage";
import GlobalNotFound from "./routes/GlobalNotFound";
import LangLayout from "./routes/LangLayout";

// Pages load on demand, so the home page does not carry the problem browser or the design system.
const page = (load: () => Promise<{ default: React.ComponentType }>) => ({
  lazy: async () => ({ Component: (await load()).default }),
});

/** "/" goes to the best language for the browser (navigator.languages). */
function RootRedirect() {
  return <Navigate to={`/${negotiateLocale(navigator.languages)}`} replace />;
}

/** "/u/<handle>", the short link printed on share cards, goes to the profile in the browser's language. */
function ProfileRedirect() {
  const { handle = "" } = useParams();
  return <Navigate to={`/${negotiateLocale(navigator.languages)}/u/${encodeURIComponent(handle)}`} replace />;
}

export const router = createBrowserRouter([
  { path: "/", element: <RootRedirect /> },
  { path: "/u/:handle", element: <ProfileRedirect /> },
  {
    path: "/:lang",
    element: <LangLayout />,
    children: [
      {
        errorElement: <ErrorPage />,
        children: [
          { index: true, ...page(() => import("./routes/LandingPage")) },
          { path: "problems", ...page(() => import("./routes/ProblemsPage")) },
          { path: "problems/:id", ...page(() => import("./routes/ProblemPage")) },
          { path: "bounties", ...page(() => import("./routes/GrandBountiesPage")) },
          { path: "community/:id", ...page(() => import("./routes/CommunityPage")) },
          { path: "submit", ...page(() => import("./routes/SubmitPage")) },
          { path: "sponsor", ...page(() => import("./routes/SponsorPage")) },
          { path: "wallet", ...page(() => import("./routes/WalletPage")) },
          { path: "join", ...page(() => import("./routes/JoinPage")) },
          { path: "leaderboard", ...page(() => import("./routes/LeaderboardPage")) },
          { path: "u/:handle", ...page(() => import("./routes/ProfilePage")) },
          { path: "prizes", ...page(() => import("./routes/PrizesPage")) },
          { path: "research", ...page(() => import("./routes/ResearchPage")) },
          { path: "login", ...page(() => import("./routes/LoginPage")) },
          { path: "dashboard", ...page(() => import("./routes/DashboardPage")) },
          { path: "terms", ...page(() => import("./routes/TermsPage")) },
          { path: "privacy", ...page(() => import("./routes/PrivacyPage")) },
          { path: "design-system", ...page(() => import("./routes/DesignSystemPage")) },
          { path: "*", ...page(() => import("./routes/NotFoundPage")) },
        ],
      },
    ],
  },
  { path: "*", element: <GlobalNotFound /> },
]);
