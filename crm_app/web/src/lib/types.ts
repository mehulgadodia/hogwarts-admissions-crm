export type Role = 'dean' | 'verifier' | 'counselor';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleLabel: string;
  capabilities: string[];
}

export interface SessionResponse {
  user: User;
  csrfToken: string;
}

export interface Student {
  id: string;
  applicationId: string;
  name: string;
  email: string;
  phone: string;
  contactMasked: boolean;
  program: string;
  intakeCycle: string;
  quotaCategory: string;
  leadSource: string;
  stage: string;
  counselorId: string;
  counselorName: string;
  city: string;
  state: string;
  totalFee: number;
  paidAmount: number;
  feeStatus: string;
  nextFollowUpAt: string | null;
  lastContactAt: string | null;
  createdAt: string;
  overdueFollowUp: boolean;
}

export interface StudentDetail extends Student {
  dateOfBirth: string;
  gender: string;
  fatherName: string;
  motherName: string;
  address: string;
  pincode: string;
  notes: string;
  seatDeposit: number;
  seatDepositPaid: boolean;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  student_id: string;
  type: string;
  status: string;
  submitted_at: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
  student_name?: string;
  application_id?: string;
  program?: string;
  stage?: string;
}

export interface FeePayment {
  id: string;
  student_id: string;
  type: string;
  amount: number;
  status: string;
  due_date: string;
  paid_at: string | null;
  transaction_id: string | null;
  student_name?: string;
  application_id?: string;
}

export interface Interaction {
  id: string;
  student_id: string;
  type: string;
  occurred_at: string;
  counselor_id: string;
  notes: string;
}

export interface SupportTicket {
  id: string;
  student_id: string;
  type: string;
  status: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  assigned_to: string | null;
  resolution: string | null;
  student_name?: string;
  application_id?: string;
}

export interface StudentBundle {
  student: StudentDetail;
  documents: DocumentRecord[];
  fees: FeePayment[];
  interactions: Interaction[];
  tickets: SupportTicket[];
}

export interface Kpis {
  totalInquiries: number;
  verifiedApplicants: number;
  offersIssued: number;
  seatsConfirmed: number;
  seatsConfirmedPercentage: number;
  overdueFollowUps: number;
}

export interface FunnelStage {
  stage: string;
  count: number;
  percentage: number;
}

export interface SeatRow {
  program: string;
  sanctioned: number;
  offered: number;
  confirmed: number;
  waitlisted: number;
  vacancy: number;
}

export interface CounselorRow {
  counselorId: string;
  counselorName: string;
  assigned: number;
  converted: number;
  conversionRate: number;
  overdueFollowUps: number;
}

export interface SourceRow {
  source: string;
  inquiries: number;
  verified: number;
  offers: number;
  confirmed: number;
  conversionRate: number;
}

export interface Dashboard {
  kpis: Kpis;
  funnel: FunnelStage[];
  seatMatrix: SeatRow[];
  counselorPerformance: CounselorRow[];
  sourceRoi: SourceRow[];
  scope: 'all' | 'own';
}

export interface FeeOverview {
  summary: {
    billed: number;
    collected: number;
    outstanding: number;
    collectionRate: number;
    overdueCount: number;
  };
  overdue: FeePayment[];
  pending: FeePayment[];
  canWrite: boolean;
}

export interface AuditEntry {
  id: number;
  ts: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  target: string;
  decision: 'allow' | 'deny';
  detail: string;
}

export interface SecurityCheck {
  id: string;
  title: string;
  detail: string;
  status: string;
}

export interface SecurityStatus {
  checks: SecurityCheck[];
  roles: { role: Role; label: string; capabilities: string[] }[];
  csp: string;
  capabilities: string[];
}

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  is_active: number;
  created_at: string;
}
