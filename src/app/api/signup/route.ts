import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { normalizeEmail } from "@/lib/email";
import { Prisma } from "@/generated/prisma/client";

const DUPLICATE_EMAIL = { error: "An account with this email already exists." };

/**
 * Self-serve tenant onboarding. Anyone can register a brand-new
 * organization here — this is what makes the platform actually
 * multi-tenant in practice, not just in the data model. The person who
 * signs up becomes that org's first institution_admin; they can invite
 * mentors from the Admin Console afterward.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const { orgName, region, name, email, password } = (body ?? {}) as {
    orgName?: unknown;
    region?: unknown;
    name?: unknown;
    email?: unknown;
    password?: unknown;
  };

  if (
    typeof orgName !== "string" || !orgName.trim() ||
    typeof name !== "string" || !name.trim() ||
    typeof email !== "string" || !email.trim() ||
    typeof password !== "string" || !password
  ) {
    return NextResponse.json(
      { error: "Organization name, your name, email, and password are all required." },
      { status: 400 }
    );
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 }
    );
  }

  // Stored lower-cased, so the duplicate check must use the same form —
  // otherwise "Ana@X.com" passes the check and then hits the unique index.
  const normalizedEmail = normalizeEmail(email);

  const existing = await db.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    return NextResponse.json(DUPLICATE_EMAIL, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  try {
    // One transaction: a failure creating the user (e.g. a concurrent
    // signup with the same email) must not leave an orphan tenant behind.
    await db.$transaction(async (tx) => {
      const tenant = await tx.tenant.create({
        data: {
          name: orgName.trim(),
          region: typeof region === "string" && region.trim() ? region.trim() : "India (Mumbai)",
          planTier: "growth",
        },
      });

      await tx.tenantSettings.create({ data: { tenantId: tenant.id } });

      await tx.user.create({
        data: {
          tenantId: tenant.id,
          name: name.trim(),
          email: normalizedEmail,
          passwordHash,
          role: "institution_admin",
        },
      });
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return NextResponse.json(DUPLICATE_EMAIL, { status: 409 });
    }
    throw err;
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
