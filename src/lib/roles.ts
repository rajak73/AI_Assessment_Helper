/** Roles that may change organization-wide configuration. */
export const ADMIN_ROLES = ["institution_admin", "platform_admin"] as const;

export function isAdminRole(role: string | null | undefined): boolean {
  return (ADMIN_ROLES as readonly string[]).includes(role ?? "");
}
