import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "./globals.css";
import "@/shared/design-system/fonts";
import { prefetchHome } from "@/shared/graphql";
import { handlePreloadError } from "@/shared/stale-chunk";
import { initTelemetry } from "@/shared/telemetry";
import { router } from "./router";

initTelemetry();

// On the home page, ask for its one query before React starts, so its answer is on its way while the
// code loads. Other pages ask for it only when the home link is hovered (SiteHeader).
if (window.location.pathname === "/") prefetchHome();

// After a deploy, a tab opened before it asks for the old build's chunks, which are gone. Vite fires
// vite:preloadError then: load the page again (shared/stale-chunk.ts), so the new build takes over.
window.addEventListener("vite:preloadError", (event) => handlePreloadError(event));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
