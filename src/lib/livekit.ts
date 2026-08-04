import { AccessToken } from "livekit-server-sdk";

/**
 * Real-Time Media Service abstraction (design doc Part VI). Token issuance
 * is pure JWT signing — no network call — so this works the moment
 * LIVEKIT_URL/API_KEY/API_SECRET are set, without redeploying anything.
 * Until then, isLiveKitConfigured() is false and callers should show the
 * "meeting infra not connected yet" state rather than a broken join button.
 */

export function isLiveKitConfigured() {
  return Boolean(
    process.env.LIVEKIT_URL &&
      process.env.LIVEKIT_API_KEY &&
      process.env.LIVEKIT_API_SECRET
  );
}

export function getLiveKitUrl() {
  return process.env.LIVEKIT_URL ?? null;
}

export type ParticipantRole = "mentor" | "student" | "ai-mentor";

/**
 * One room per session, named after the session's stable meetingRoomId
 * (see Session.meetingRoomId in schema.prisma) so re-joining always lands
 * in the same room regardless of who generates the link.
 */
export async function createRoomAccessToken(params: {
  roomName: string;
  identity: string;
  name: string;
  role: ParticipantRole;
}) {
  if (!isLiveKitConfigured()) {
    throw new Error("LiveKit is not configured (missing LIVEKIT_URL/API_KEY/API_SECRET)");
  }

  const at = new AccessToken(process.env.LIVEKIT_API_KEY!, process.env.LIVEKIT_API_SECRET!, {
    identity: params.identity,
    name: params.name,
    // AI Mentor and mentor connections can outlive a single browser tab's
    // token lifetime during a long session; students get a shorter grant.
    ttl: params.role === "student" ? "2h" : "6h",
  });

  at.addGrant({
    room: params.roomName,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    // Only mentors/AI Mentor can mute others or remove a disruptive participant.
    roomAdmin: params.role === "mentor",
  });

  return at.toJwt();
}
