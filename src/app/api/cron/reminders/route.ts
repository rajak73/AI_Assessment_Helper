import { NextResponse } from "next/server";
import { processDueReminders } from "@/lib/reminders";
import { advanceSessionLifecycle } from "@/lib/session-lifecycle";

// Hit by an external scheduler (Vercel Cron, GitHub Actions, plain cron
// curling this URL every few minutes). If CRON_SECRET is set, callers must
// send it as a Bearer token — otherwise this endpoint is open, which is
// fine for local dev but should always be set in production.
//
// Runs both periodic jobs in one call: reminder sends AND the session
// lifecycle state machine (scheduled→live→completed, with the completion
// report generated as part of that transition) — see
// src/lib/reminders.ts and src/lib/session-lifecycle.ts.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Sequential, not parallel — reminders should see a session's pre-tick
  // status, and lifecycle should run last so a just-completed session
  // doesn't also get evaluated for reminders in the same tick.
  const reminders = await processDueReminders();
  const lifecycle = await advanceSessionLifecycle();

  return NextResponse.json({ reminders, lifecycle });
}
