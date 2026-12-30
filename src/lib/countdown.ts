/** The lobby ring fills over the last ten minutes before a session starts. */
export const LOBBY_WINDOW_SECONDS = 10 * 60;

/** Whole seconds from `now` until `start`, never negative. */
export function secondsUntil(start: Date | string, now: number): number {
  return Math.max(0, Math.ceil((new Date(start).getTime() - now) / 1000));
}

/** How full the lobby ring is: 0 ten or more minutes out, 1 at the start. */
export function lobbyProgress(secondsLeft: number): number {
  return 1 - Math.min(secondsLeft, LOBBY_WINDOW_SECONDS) / LOBBY_WINDOW_SECONDS;
}

/** "04:09", "1:05:09", or "2d 3h" for a start that is days away. */
export function formatCountdown(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  const mmss = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  if (days > 0) return `${days}d ${hours}h`;
  return hours > 0 ? `${hours}:${mmss}` : mmss;
}
