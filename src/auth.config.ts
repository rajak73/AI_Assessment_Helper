import type { NextAuthConfig } from "next-auth";
import { NextResponse } from "next/server";

// Edge-safe config: no Prisma/bcrypt imports here, so this file can run
// inside Next.js middleware/proxy (Edge runtime). The Credentials provider
// itself is added only in the Node-runtime `auth.ts`, which spreads this
// config — jwt/session callbacks live here (pure token manipulation, no DB)
// so the enriched role/tenantId are available to BOTH the proxy's
// `authorized` check and the full server-side auth().
export const authConfig = {
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const isLoggedIn = !!auth?.user;
      const pathname = request.nextUrl.pathname;

      if (!isLoggedIn) return false;

      if (pathname.startsWith("/admin")) {
        const role = auth?.user?.role;
        const allowed = role === "institution_admin" || role === "platform_admin";
        if (!allowed) {
          return NextResponse.redirect(new URL("/dashboard", request.nextUrl.origin));
        }
      }

      return true;
    },
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.tenantName = user.tenantName;
        token.id = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.tenantId = token.tenantId as string;
        session.user.tenantName = token.tenantName as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
