/**
 * Emails are stored lower-cased (see /api/signup), so every lookup and
 * duplicate check must normalise the typed address the same way. Without
 * this, someone who signs up as "Ana@Example.com" can't log in by typing
 * the same address.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
