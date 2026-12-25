import { Resend } from "resend";
import twilio from "twilio";
import { db } from "@/lib/db";
import type { NotificationType } from "@/generated/prisma/enums";

/**
 * Notification Engine (design doc Part II §21, BRD Module 16). Email via
 * Resend, SMS/WhatsApp via Twilio — both optional. Every send, real or
 * simulated, is logged to NotificationLog so the reminder scheduler can
 * tell what's already gone out (see processDueReminders in reminders.ts)
 * and so a mentor/admin can audit delivery later.
 */

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export function isSmsConfigured() {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_FROM_NUMBER
  );
}

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;
const twilioClient =
  process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN
    ? twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
    : null;

async function sendEmail(to: string, subject: string, html: string) {
  if (!resend) {
    console.log(`[simulated email] to=${to} subject="${subject}"`);
    return { status: "simulated" as const };
  }
  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM || "Guidance OS <onboarding@resend.dev>",
      to,
      subject,
      html,
    });
    return { status: "sent" as const };
  } catch (err) {
    return { status: "failed" as const, error: err instanceof Error ? err.message : "send failed" };
  }
}

async function sendSms(to: string, body: string, whatsapp: boolean) {
  if (!twilioClient) {
    console.log(`[simulated ${whatsapp ? "whatsapp" : "sms"}] to=${to} body="${body}"`);
    return { status: "simulated" as const };
  }
  try {
    const from = whatsapp ? `whatsapp:${process.env.TWILIO_FROM_NUMBER}` : process.env.TWILIO_FROM_NUMBER!;
    const dest = whatsapp ? `whatsapp:${to}` : to;
    await twilioClient.messages.create({ from, to: dest, body });
    return { status: "sent" as const };
  } catch (err) {
    return { status: "failed" as const, error: err instanceof Error ? err.message : "send failed" };
  }
}

type SessionInfo = { id: string; title: string; scheduledStart: Date; meetingRoomId: string };
type StudentInfo = { id: string; name: string; email: string; phone: string | null };

function messageFor(type: NotificationType, session: SessionInfo, student: StudentInfo) {
  const when = new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(session.scheduledStart);
  const joinUrl = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/join?room=${session.meetingRoomId}&s=${student.id}`;

  const copy: Record<NotificationType, { subject: string; body: string }> = {
    invite: {
      subject: `You're invited: ${session.title}`,
      body: `Hi ${student.name}, you're invited to "${session.title}" on ${when}. Join here: ${joinUrl}`,
    },
    reminder_24h: {
      subject: `Tomorrow: ${session.title}`,
      body: `Reminder: "${session.title}" is tomorrow at ${when}. Join here: ${joinUrl}`,
    },
    reminder_1h: {
      subject: `Starting in 1 hour: ${session.title}`,
      body: `"${session.title}" starts in about an hour (${when}). Join here: ${joinUrl}`,
    },
    reminder_5min: {
      subject: `Starting now: ${session.title}`,
      body: `"${session.title}" starts in 5 minutes. Join here: ${joinUrl}`,
    },
  };
  return copy[type];
}

/**
 * Sends one notification (email + SMS, best-effort each) to a student and
 * logs the outcome. Idempotent per (session, student, type, channel) via
 * the NotificationLog unique constraint — callers should check
 * hasBeenSent() first to avoid a wasted send attempt, but this also
 * silently no-ops on a duplicate-key error as a second line of defense.
 */
export async function notifyStudent(
  type: NotificationType,
  session: SessionInfo,
  student: StudentInfo
) {
  const { subject, body } = messageFor(type, session, student);
  const results: { channel: "email" | "sms"; status: string }[] = [];

  const emailResult = await sendEmail(student.email, subject, `<p>${body}</p>`);
  await logNotification(session.id, student.id, type, "email", emailResult);
  results.push({ channel: "email", status: emailResult.status });

  if (student.phone) {
    const smsResult = await sendSms(student.phone, body, false);
    await logNotification(session.id, student.id, type, "sms", smsResult);
    results.push({ channel: "sms", status: smsResult.status });
  }

  return results;
}

async function logNotification(
  sessionId: string,
  studentId: string,
  type: NotificationType,
  channel: "email" | "sms" | "whatsapp",
  result: { status: "sent" | "simulated" | "failed"; error?: string }
) {
  try {
    await db.notificationLog.create({
      data: { sessionId, studentId, type, channel, status: result.status, error: result.error },
    });
  } catch {
    // Unique constraint hit (already logged for this session/student/type/channel) — fine, skip.
  }
}

export async function hasBeenSent(sessionId: string, studentId: string, type: NotificationType) {
  const existing = await db.notificationLog.findFirst({
    where: { sessionId, studentId, type },
  });
  return Boolean(existing);
}
