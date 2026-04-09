// ZEDU – Shared TypeScript interfaces
// These mirror the Prisma schema and are used across frontend components.

export type Role = "ADMIN" | "TEACHER" | "STUDENT" | "PARENT" | "GOV";
export type Gender = "MALE" | "FEMALE" | "OTHER";
export type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE" | "EXCUSED";
export type PaymentStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type PaymentMethod = "CASH" | "MOBILE_MONEY" | "BANK_TRANSFER" | "CHEQUE";
export type SyncActionType = "CREATE" | "UPDATE" | "DELETE";
export type SyncActionStatus = "PENDING" | "SYNCED" | "FAILED";
export type SubmissionStatus = "DRAFT" | "SUBMITTED" | "GRADED";
export type MediaQuality = "LOW" | "MEDIUM" | "HIGH";
export type QuestionType = "MCQ" | "TRUE_FALSE" | "SHORT_ANSWER";

// ---------------------------------------------------------------------------
// Domain interfaces
// ---------------------------------------------------------------------------

export interface School {
  id: string;
  name: string;
  code: string;
  address?: string;
  province?: string;
  district?: string;
  phoneNumber?: string;
  email?: string;
  logoUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  schoolId?: string;
  firstName: string;
  lastName: string;
  email?: string;
  phone?: string;
  role: Role;
  gender?: Gender;
  dateOfBirth?: Date;
  avatarUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Class {
  id: string;
  schoolId: string;
  name: string;
  grade: string;
  stream?: string;
  teacherId?: string;
  year: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Enrollment {
  id: string;
  studentId: string;
  classId: string;
  enrolledAt: Date;
  isActive: boolean;
}

export interface Lesson {
  id: string;
  classId: string;
  teacherId: string;
  title: string;
  description?: string;
  subject: string;
  scheduledAt: Date;
  durationMin: number;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Media {
  id: string;
  lessonId: string;
  title: string;
  url: string;
  mimeType: string;
  quality: MediaQuality;
  sizeBytes?: number;
  createdAt: Date;
}

export interface Question {
  id: string;
  assignmentId: string;
  type: QuestionType;
  text: string;
  hint?: string;
  feedback?: string;
  options?: QuestionOption[];
  correctAnswer?: string;
  marks: number;
  orderIndex: number;
}

export interface QuestionOption {
  label: string;
  value: string;
}

export interface Assignment {
  id: string;
  lessonId: string;
  title: string;
  instructions?: string;
  dueDate: Date;
  maxScore: number;
  isPublished: boolean;
  questions?: Question[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  answers: Record<string, string>;
  score?: number;
  feedback?: string;
  status: SubmissionStatus;
  submittedAt?: Date;
  gradedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Attendance {
  id: string;
  lessonId: string;
  classId: string;
  studentId: string;
  status: AttendanceStatus;
  note?: string;
  takenAt: Date;
}

export interface PaymentRecord {
  id: string;
  schoolId: string;
  studentId: string;
  amount: number; // ZMW
  term: string;
  description?: string;
  method: PaymentMethod;
  status: PaymentStatus;
  receiptImage?: string;
  receiptRef?: string;
  paidAt?: Date;
  verifiedAt?: Date;
  verifiedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ---------------------------------------------------------------------------
// Offline sync interfaces
// ---------------------------------------------------------------------------

export interface SyncAction {
  id: string;
  userId?: string;
  entity: string;
  entityId?: string;
  actionType: SyncActionType;
  payload: Record<string, unknown>;
  status: SyncActionStatus;
  attempts: number;
  lastError?: string;
  createdAt: Date;
  syncedAt?: Date;
}

/** Local (IndexedDB / Dexie) representation of an outbox item before it has
 *  been uploaded to the server. */
export interface OutboxItem {
  id?: number; // auto-increment in Dexie
  tempId: string; // client-side UUID
  entity: string;
  entityId?: string;
  actionType: SyncActionType;
  payload: Record<string, unknown>;
  createdAt: number; // Unix ms timestamp
  attempts: number;
  lastError?: string;
}

// ---------------------------------------------------------------------------
// Admin dashboard view models
// ---------------------------------------------------------------------------

export interface StudentFeesSummary {
  studentId: string;
  studentName: string;
  grade: string;
  totalFees: number; // ZMW
  totalPaid: number; // ZMW
  outstanding: number; // ZMW
  lastPaymentDate?: Date;
  lastPaymentStatus: PaymentStatus;
}

export interface GradeEntry {
  studentId: string;
  studentName: string;
  assignmentId: string;
  score?: number;
  feedback?: string;
  status: SubmissionStatus;
}

// ---------------------------------------------------------------------------
// Auth interfaces (OTP-based, swappable providers)
// ---------------------------------------------------------------------------

export interface OtpRequest {
  identifier: string; // phone number or email
  channel: "sms" | "email";
}

export interface OtpVerifyRequest {
  identifier: string;
  token: string;
  channel: "sms" | "email";
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

/** Generic OTP provider interface – swap between Twilio and AfricasTalking. */
export interface OtpProvider {
  sendOtp(to: string, code: string, channel: "sms" | "email"): Promise<void>;
}

// ---------------------------------------------------------------------------
// Quiz state machine interfaces
// ---------------------------------------------------------------------------

export type QuizState =
  | "idle"
  | "loading"
  | "question"
  | "hint"
  | "feedback"
  | "review"
  | "completed";

export interface QuizAnswer {
  questionId: string;
  value: string;
  isCorrect?: boolean;
  answeredAt: number; // Unix ms
}

export interface QuizSession {
  id: string; // local UUID
  assignmentId: string;
  studentId?: string; // undefined = guest mode
  answers: QuizAnswer[];
  startedAt: number;
  completedAt?: number;
  score?: number;
}
