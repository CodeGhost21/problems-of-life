import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "./globals.css";
import "@/shared/design-system/fonts";
import { handlePreloadError } from "@/shared/stale-chunk";
import { initTelemetry } from "@/shared/telemetry";
import { router } from "./router";

initTelemetry();

// After a deploy, a tab opened before it asks for the old build's chunks, which are gone. Vite fires
// vite:preloadError then: load the page again (shared/stale-chunk.ts), so the new build takes over.
window.addEventListener("vite:preloadError", (event) => handlePreloadError(event));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
