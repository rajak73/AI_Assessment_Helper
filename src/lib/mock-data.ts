import type {
  Session,
  StudentReport,
  Escalation,
  Participant,
} from "./types";

export const mentor = {
  name: "Priya Nair",
  initials: "PN",
  role: "Mentor · Full-Stack Track",
  org: "Nova Bootcamp",
};

export const sessions: Session[] = [
  {
    id: "checkout-flow",
    title: "Checkout Flow Assignment Briefing",
    jobDescriptionTitle: "Frontend Engineer (React)",
    status: "live",
    scheduledStart: "Today · 2:00 PM",
    durationMinutes: 60,
    invitedCount: 60,
    joinedCount: 47,
  },
  {
    id: "api-design",
    title: "API Design Fundamentals",
    jobDescriptionTitle: "Backend Engineer (Node.js)",
    status: "scheduled",
    scheduledStart: "Tomorrow · 10:00 AM",
    durationMinutes: 60,
    invitedCount: 32,
    joinedCount: 0,
  },
  {
    id: "react-performance",
    title: "React Performance Assignment",
    jobDescriptionTitle: "Frontend Engineer, Senior",
    status: "scheduled",
    scheduledStart: "Aug 6 · 2:00 PM",
    durationMinutes: 120,
    invitedCount: 85,
    joinedCount: 0,
  },
  {
    id: "data-pipeline",
    title: "Data Pipeline Assignment Review",
    jobDescriptionTitle: "Data Engineer",
    status: "completed",
    scheduledStart: "Aug 2 · 11:00 AM",
    durationMinutes: 60,
    invitedCount: 70,
    joinedCount: 64,
  },
  {
    id: "system-design-prep",
    title: "System Design Mock Interview Prep",
    jobDescriptionTitle: "not attached yet",
    status: "draft",
    scheduledStart: "Not scheduled",
    durationMinutes: 30,
    invitedCount: 0,
    joinedCount: 0,
  },
];

export const escalations: Escalation[] = [
  {
    id: "e1",
    question: "Does the assignment grade dark mode support specifically?",
    studentName: "Rohit Sharma",
    reason: "outside JD scope",
    minutesAgo: 4,
  },
  {
    id: "e2",
    question:
      "Can I use a UI library like MUI instead of building components from scratch?",
    studentName: "Ananya Iyer",
    reason: "low confidence",
    minutesAgo: 11,
  },
];

export const participants: Participant[] = [
  {
    id: "p1",
    name: "Rohit Sharma",
    initials: "RS",
    joinedAt: "2:01 PM",
    speaking: true,
    questionsAsked: 2,
  },
  {
    id: "p2",
    name: "Ananya Iyer",
    initials: "AI",
    joinedAt: "2:02 PM",
    speaking: false,
    questionsAsked: 1,
  },
  {
    id: "p3",
    name: "Karan Verma",
    initials: "KV",
    joinedAt: "2:00 PM",
    speaking: true,
    questionsAsked: 0,
  },
  {
    id: "p4",
    name: "Sneha Desai",
    initials: "SD",
    joinedAt: "2:04 PM",
    speaking: false,
    questionsAsked: 0,
    note: "reconnected once",
  },
];

export const studentReports: StudentReport[] = [
  {
    id: "s1",
    name: "Rohit Sharma",
    initials: "RS",
    attendance: "present",
    participationScore: 91,
    communication: "strong",
    engagement: "high",
    aiRemarks:
      "Asked sharp, on-topic questions about error handling; clearly engaged throughout.",
  },
  {
    id: "s2",
    name: "Ananya Iyer",
    initials: "AI",
    attendance: "present",
    participationScore: 74,
    communication: "adequate",
    engagement: "moderate",
    aiRemarks:
      "Participated in chat but not verbally; suggest encouraging voice questions next session.",
  },
  {
    id: "s3",
    name: "Karan Verma",
    initials: "KV",
    attendance: "present",
    participationScore: 88,
    communication: "strong",
    engagement: "high",
    aiRemarks:
      "Asked the timeout-handling question that shaped a key discussion segment.",
  },
  {
    id: "s4",
    name: "Sneha Desai",
    initials: "SD",
    attendance: "partial",
    participationScore: 52,
    communication: "adequate",
    engagement: "low",
    aiRemarks:
      "Reconnected once, missed ~6 min; engagement lower but not flagged as disengagement (technical issue noted).",
  },
  {
    id: "s5",
    name: "Vivaan Mehta",
    initials: "VM",
    attendance: "absent",
    participationScore: null,
    communication: null,
    engagement: null,
    aiRemarks: "Did not join. Auto-reminder for reschedule sent.",
  },
];

export const skillGap = [
  { skill: "State management", pct: 88 },
  { skill: "Error handling", pct: 80 },
  { skill: "Accessibility", pct: 42 },
  { skill: "TypeScript fluency", pct: 65 },
];

export const keyTopics = [
  "Payment form validation",
  "Optimistic UI",
  "Error handling on checkout",
  "TypeScript vs JS",
  "Accessibility on forms",
  "Cart state management",
];

export const orgMentors = [
  {
    name: "Priya Nair",
    track: "Full-Stack Track",
    sessions30d: 14,
    avgAttendance: 89,
    avgCsat: 4.4,
    active: true,
  },
  {
    name: "Arvind Rao",
    track: "Data Engineering Track",
    sessions30d: 9,
    avgAttendance: 83,
    avgCsat: 4.1,
    active: true,
  },
  {
    name: "Meera Pillai",
    track: "Placement Prep",
    sessions30d: 21,
    avgAttendance: 91,
    avgCsat: 4.6,
    active: true,
  },
  {
    name: "Dev Kapoor",
    track: "Backend Track",
    sessions30d: 0,
    avgAttendance: null,
    avgCsat: null,
    active: false,
  },
];
