import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "./globals.css";
import "@/shared/design-system/fonts";
import { initTelemetry } from "@/shared/telemetry";
import { router } from "./router";

initTelemetry();

// After a deploy, a tab opened before it asks for the old build's chunks, which are gone. Vite fires
// vite:preloadError then: load the page again, once a minute at most, so the new build takes over.
window.addEventListener("vite:preloadError", (event) => {
  const key = "pol:reloaded-for-chunk";
  const last = Number(sessionStorage.getItem(key) ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem(key, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
