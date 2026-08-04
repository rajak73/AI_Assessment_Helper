import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

/**
 * Self-serve tenant onboarding. Anyone can register a brand-new
 * organization here — this is what makes the platform actually
 * multi-tenant in practice, not just in the data model. The person who
 * signs up becomes that org's first institution_admin; they can invite
 * mentors from the Admin Console afterward.
 */
export async function POST(req: Request) {
  const body = await req.json();
  const { orgName, region, name, email, password } = body as {
    orgName?: string;
    region?: string;
    name?: string;
    email?: string;
    password?: string;
  };

  if (!orgName?.trim() || !name?.trim() || !email?.trim() || !password) {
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

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json(
      { error: "An account with this email already exists." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const tenant = await db.tenant.create({
    data: {
      name: orgName.trim(),
      region: region || "India (Mumbai)",
      planTier: "growth",
    },
  });

  await db.tenantSettings.create({ data: { tenantId: tenant.id } });

  await db.user.create({
    data: {
      tenantId: tenant.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      role: "institution_admin",
    },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
