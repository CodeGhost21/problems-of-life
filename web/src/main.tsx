import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "./globals.css";
import "@/shared/design-system/fonts";
import { initTelemetry } from "@/shared/telemetry";
import { router } from "./router";

initTelemetry();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
