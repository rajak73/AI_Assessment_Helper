import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const DEMO_PASSWORD = "demo1234";

async function main() {
  console.log("Seeding Guidance OS…");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await db.escalation.deleteMany();
  await db.sessionReport.deleteMany();
  await db.sessionStudent.deleteMany();
  await db.session.deleteMany();
  await db.assignmentTemplate.deleteMany();
  await db.student.deleteMany();
  await db.user.deleteMany();
  await db.tenant.deleteMany();

  const tenant = await db.tenant.create({
    data: {
      name: "Nova Bootcamp",
      region: "India (Mumbai)",
      planTier: "enterprise",
    },
  });

  const priya = await db.user.create({
    data: {
      tenant: { connect: { id: tenant.id } },
      name: "Priya Nair",
      email: "priya@novabootcamp.dev",
      passwordHash,
      role: "mentor",
      track: "Full-Stack Track",
    },
  });

  await db.user.createMany({
    data: [
      { tenantId: tenant.id, name: "Arvind Rao", email: "arvind@novabootcamp.dev", passwordHash, role: "mentor", track: "Data Engineering Track" },
      { tenantId: tenant.id, name: "Meera Pillai", email: "meera@novabootcamp.dev", passwordHash, role: "mentor", track: "Placement Prep" },
      { tenantId: tenant.id, name: "Dev Kapoor", email: "dev@novabootcamp.dev", passwordHash, role: "mentor", track: "Backend Track" },
      { tenantId: tenant.id, name: "Sanjay Oberoi", email: "sanjay@novabootcamp.dev", passwordHash, role: "institution_admin" },
    ],
  });

  const template = await db.assignmentTemplate.create({
    data: {
      tenant: { connect: { id: tenant.id } },
      title: "Checkout Flow Assignment",
      description:
        "Build a checkout flow with cart state, payment form validation, and optimistic UI for a mock e-commerce app.",
      jobDescription:
        "Frontend Engineer (React) — strong state management fundamentals, form validation, accessibility, TypeScript preferred.",
    },
  });

  const studentSeed = [
    { name: "Rohit Sharma", email: "rohit@students.dev", phone: "+91 98200 00001" },
    { name: "Ananya Iyer", email: "ananya@students.dev", phone: "+91 98200 00002" },
    { name: "Karan Verma", email: "karan@students.dev", phone: "+91 98200 00003" },
    { name: "Sneha Desai", email: "sneha@students.dev", phone: "+91 98200 00004" },
    { name: "Vivaan Mehta", email: "vivaan@students.dev", phone: "+91 98200 00005" },
  ];

  const students = [];
  for (const s of studentSeed) {
    students.push(
      await db.student.create({ data: { tenant: { connect: { id: tenant.id } }, ...s } })
    );
  }

  const now = new Date("2026-08-04T14:00:00Z");

  const liveSession = await db.session.create({
    data: {
      tenant: { connect: { id: tenant.id } },
      createdBy: { connect: { id: priya.id } },
      template: { connect: { id: template.id } },
      title: "Checkout Flow Assignment Briefing",
      description: template.description,
      jobDescription: template.jobDescription,
      jobDescriptionTitle: "Frontend Engineer (React)",
      status: "live",
      scheduledStart: now,
      durationMinutes: 60,
      actualStart: now,
      toneApproved: true,
    },
  });

  await db.sessionStudent.create({
    data: { sessionId: liveSession.id, studentId: students[0].id, inviteStatus: "joined", joinTime: now, speakingSeconds: 252, questionsAsked: 2 },
  });
  await db.sessionStudent.create({
    data: { sessionId: liveSession.id, studentId: students[1].id, inviteStatus: "joined", joinTime: now, speakingSeconds: 40, questionsAsked: 1 },
  });
  await db.sessionStudent.create({
    data: { sessionId: liveSession.id, studentId: students[2].id, inviteStatus: "joined", joinTime: now, speakingSeconds: 300, questionsAsked: 0 },
  });
  await db.sessionStudent.create({
    data: { sessionId: liveSession.id, studentId: students[3].id, inviteStatus: "joined", joinTime: now, speakingSeconds: 15, questionsAsked: 0 },
  });

  await db.escalation.createMany({
    data: [
      {
        sessionId: liveSession.id,
        studentName: "Rohit Sharma",
        question: "Does the assignment grade dark mode support specifically?",
        reason: "outside JD scope",
      },
      {
        sessionId: liveSession.id,
        studentName: "Ananya Iyer",
        question: "Can I use a UI library like MUI instead of building components from scratch?",
        reason: "low confidence",
      },
    ],
  });

  const completedSession = await db.session.create({
    data: {
      tenant: { connect: { id: tenant.id } },
      createdBy: { connect: { id: priya.id } },
      template: { connect: { id: template.id } },
      title: "Checkout Flow Assignment Briefing",
      description: template.description,
      jobDescription: template.jobDescription,
      jobDescriptionTitle: "Frontend Engineer (React)",
      status: "completed",
      scheduledStart: new Date("2026-08-02T11:00:00Z"),
      durationMinutes: 60,
      actualStart: new Date("2026-08-02T11:00:00Z"),
      actualEnd: new Date("2026-08-02T12:00:00Z"),
      toneApproved: true,
    },
  });

  const reportRows: {
    studentId: string;
    inviteStatus: "joined" | "no_show";
    participationScore: number | null;
    communication: "strong" | "adequate" | null;
    engagement: "high" | "moderate" | "low" | null;
    aiRemarks: string;
  }[] = [
    { studentId: students[0].id, inviteStatus: "joined", participationScore: 91, communication: "strong", engagement: "high", aiRemarks: "Asked sharp, on-topic questions about error handling; clearly engaged throughout." },
    { studentId: students[1].id, inviteStatus: "joined", participationScore: 74, communication: "adequate", engagement: "moderate", aiRemarks: "Participated in chat but not verbally; suggest encouraging voice questions next session." },
    { studentId: students[2].id, inviteStatus: "joined", participationScore: 88, communication: "strong", engagement: "high", aiRemarks: "Asked the timeout-handling question that shaped a key discussion segment." },
    { studentId: students[3].id, inviteStatus: "joined", participationScore: 52, communication: "adequate", engagement: "low", aiRemarks: "Reconnected once, missed ~6 min; engagement lower but not flagged as disengagement (technical issue noted)." },
    { studentId: students[4].id, inviteStatus: "no_show", participationScore: null, communication: null, engagement: null, aiRemarks: "Did not join. Auto-reminder for reschedule sent." },
  ];

  for (const row of reportRows) {
    await db.sessionStudent.create({
      data: {
        sessionId: completedSession.id,
        studentId: row.studentId,
        inviteStatus: row.inviteStatus,
        joinTime: row.inviteStatus === "joined" ? new Date("2026-08-02T11:00:00Z") : null,
        leaveTime: row.inviteStatus === "joined" ? new Date("2026-08-02T12:01:00Z") : null,
        participationScore: row.participationScore ?? undefined,
        communication: row.communication ?? undefined,
        engagement: row.engagement ?? undefined,
        aiRemarks: row.aiRemarks,
      },
    });
  }

  await db.sessionReport.create({
    data: {
      sessionId: completedSession.id,
      invitedCount: 60,
      joinedCount: 54,
      attendancePct: 90,
      questionsAsked: 31,
      keyTopics: [
        "Payment form validation",
        "Optimistic UI",
        "Error handling on checkout",
        "TypeScript vs JS",
        "Accessibility on forms",
        "Cart state management",
      ],
    },
  });

  await db.session.createMany({
    data: [
      {
        tenantId: tenant.id,
        createdById: priya.id,
        title: "API Design Fundamentals",
        description: "REST API design for a resource-oriented backend service.",
        jobDescription: "Backend Engineer (Node.js) — REST design, validation, error handling.",
        jobDescriptionTitle: "Backend Engineer (Node.js)",
        status: "scheduled",
        scheduledStart: new Date("2026-08-05T10:00:00Z"),
        durationMinutes: 60,
      },
      {
        tenantId: tenant.id,
        createdById: priya.id,
        title: "React Performance Assignment",
        description: "Diagnosing and fixing render performance issues in a mid-size React app.",
        jobDescription: "Frontend Engineer, Senior — profiling, memoization, virtualization.",
        jobDescriptionTitle: "Frontend Engineer, Senior",
        status: "scheduled",
        scheduledStart: new Date("2026-08-06T14:00:00Z"),
        durationMinutes: 120,
      },
      {
        tenantId: tenant.id,
        createdById: priya.id,
        title: "System Design Mock Interview Prep",
        description: "",
        jobDescription: "",
        jobDescriptionTitle: "",
        status: "draft",
        scheduledStart: new Date("2026-08-10T09:00:00Z"),
        durationMinutes: 30,
      },
    ],
  });

  // ---- Second tenant, to prove multi-tenant data isolation ----
  const brightMinds = await db.tenant.create({
    data: {
      name: "Bright Minds Academy",
      region: "EU (Frankfurt)",
      planTier: "growth",
    },
  });

  await db.user.create({
    data: {
      tenant: { connect: { id: brightMinds.id } },
      name: "Fatima Al-Sayed",
      email: "fatima@brightminds.dev",
      passwordHash,
      role: "institution_admin",
    },
  });

  const omar = await db.user.create({
    data: {
      tenant: { connect: { id: brightMinds.id } },
      name: "Omar Haddad",
      email: "omar@brightminds.dev",
      passwordHash,
      role: "mentor",
      track: "Product Design Track",
    },
  });

  const bmStudents = [];
  for (const s of [
    { name: "Lina Farouk", email: "lina@bm-students.dev", phone: "+49 151 0000001" },
    { name: "Youssef Nasser", email: "youssef@bm-students.dev", phone: "+49 151 0000002" },
    { name: "Maya Haddad", email: "maya@bm-students.dev", phone: "+49 151 0000003" },
  ]) {
    bmStudents.push(
      await db.student.create({ data: { tenant: { connect: { id: brightMinds.id } }, ...s } })
    );
  }

  const bmCompletedSession = await db.session.create({
    data: {
      tenant: { connect: { id: brightMinds.id } },
      createdBy: { connect: { id: omar.id } },
      title: "UX Case Study Assignment Briefing",
      description: "Redesign a checkout funnel and present a usability rationale.",
      jobDescription: "Product Designer — usability heuristics, prototyping, stakeholder communication.",
      jobDescriptionTitle: "Product Designer",
      status: "completed",
      scheduledStart: new Date("2026-08-01T09:00:00Z"),
      durationMinutes: 60,
      actualStart: new Date("2026-08-01T09:00:00Z"),
      actualEnd: new Date("2026-08-01T10:00:00Z"),
      toneApproved: true,
    },
  });

  await db.sessionStudent.createMany({
    data: [
      { sessionId: bmCompletedSession.id, studentId: bmStudents[0].id, inviteStatus: "joined", participationScore: 82, communication: "strong", engagement: "high", aiRemarks: "Framed the usability rationale clearly and tied it back to the JD's stakeholder-communication expectation." },
      { sessionId: bmCompletedSession.id, studentId: bmStudents[1].id, inviteStatus: "joined", participationScore: 69, communication: "adequate", engagement: "moderate", aiRemarks: "Solid prototype walkthrough; could push further on heuristic justification." },
      { sessionId: bmCompletedSession.id, studentId: bmStudents[2].id, inviteStatus: "no_show", aiRemarks: "Did not join. Auto-reminder for reschedule sent." },
    ],
  });

  await db.sessionReport.create({
    data: {
      sessionId: bmCompletedSession.id,
      invitedCount: 3,
      joinedCount: 2,
      attendancePct: 67,
      questionsAsked: 8,
      keyTopics: ["Usability heuristics", "Prototyping fidelity", "Stakeholder presentation"],
    },
  });

  await db.session.create({
    data: {
      tenant: { connect: { id: brightMinds.id } },
      createdBy: { connect: { id: omar.id } },
      title: "Design Systems Assignment",
      description: "Build a small component library with documented usage guidelines.",
      jobDescription: "Product Designer — design systems, component thinking, documentation.",
      jobDescriptionTitle: "Product Designer",
      status: "scheduled",
      scheduledStart: new Date("2026-08-08T09:00:00Z"),
      durationMinutes: 60,
    },
  });

  console.log("Seed complete.");
  console.log({ tenant: tenant.name, students: students.length });
  console.log({ tenant: brightMinds.name, students: bmStudents.length });
  console.log(`Demo password for all seeded users: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
