/**
 * Local stand-in for a deployed cron job. Run once (`npx tsx scripts/reminder-worker.ts`)
 * or continuously (`npx tsx scripts/reminder-worker.ts --watch`) to poll for
 * due 24h/1h/5min reminders AND advance the session lifecycle
 * (scheduled→live→completed, generating the report on completion) every
 * minute. In production, point an actual scheduler (Vercel Cron, GitHub
 * Actions, etc.) at GET /api/cron/reminders instead of running this script.
 */
import "dotenv/config";
import { processDueReminders } from "../src/lib/reminders";
import { advanceSessionLifecycle } from "../src/lib/session-lifecycle";

async function tick() {
  const reminders = await processDueReminders();
  const lifecycle = await advanceSessionLifecycle();
  const stamp = new Date().toISOString();
  console.log(
    `[${stamp}] reminders: checked=${reminders.checked} sent=${reminders.sent} skippedByToggle=${reminders.skippedByToggle} | lifecycle: started=${lifecycle.startedCount} completed=${lifecycle.completedCount}`
  );
}

const watch = process.argv.includes("--watch");

if (watch) {
  console.log("Worker running — polling every 60s. Ctrl+C to stop.");
  tick();
  setInterval(tick, 60_000);
} else {
  tick().then(() => process.exit(0));
}
