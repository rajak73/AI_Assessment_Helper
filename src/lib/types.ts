export type SessionStatus = "draft" | "scheduled" | "live" | "completed";

export type Session = {
  id: string;
  title: string;
  jobDescriptionTitle: string;
  status: SessionStatus;
  scheduledStart: string;
  durationMinutes: number;
  invitedCount: number;
  joinedCount: number;
};

export type EngagementLevel = "high" | "moderate" | "low";
export type RatingLevel = "strong" | "adequate" | "weak";
export type AttendanceStatus = "present" | "partial" | "absent";

export type StudentReport = {
  id: string;
  name: string;
  initials: string;
  attendance: AttendanceStatus;
  participationScore: number | null;
  communication: RatingLevel | null;
  engagement: EngagementLevel | null;
  aiRemarks: string;
};

export type Escalation = {
  id: string;
  question: string;
  studentName: string;
  reason: string;
  minutesAgo: number;
};

export type Participant = {
  id: string;
  name: string;
  initials: string;
  joinedAt: string;
  speaking: boolean;
  questionsAsked: number;
  note?: string;
};
