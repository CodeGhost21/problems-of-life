// Runs once when the Next.js server starts (server build only: see pageExtensions in next.config.ts).
// Starts the scheduler that dispatches check runs and takes back overdue ones.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const { startScheduler } = await import("@/modules/answers/server");
    startScheduler();
  } catch (error) {
    // A server without its configuration still serves the site; the API answers 500 until it is set.
    console.error(JSON.stringify({ time: new Date().toISOString(), level: "error", message: "scheduler not started", error: String(error) }));
  }
}
