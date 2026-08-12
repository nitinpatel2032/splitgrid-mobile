export type ProjectRole = 'owner' | 'manager' | 'accountant' | 'viewer';
export type ProjectStatus = 'active' | 'completed';

export interface ProjectSummary {
  budget: number;
  received: number;
  spent: number;
  labourExpense: number;
  otherExpense: number;
  totalSpent: number;
  remaining: number;
  budgetRemaining: number;
  cashRemaining: number;
  utilizationPercent: number;
  spendingByCategory: Array<{ category: string; amount: number; count: number }>;
  spendingByPayee: Array<{ payee: string; amount: number; count: number }>;
}

export interface ProjectTransaction {
  _id: string;
  projectId: string;
  type: 'received' | 'expense';
  amount: number;
  date: string;
  purpose: string;
  category: string;
  paidTo?: string;
  labourMemberId?: string;
  expenseKind?: 'labour' | 'other';
  paymentMethod?: 'cash' | 'upi' | 'bank_transfer' | 'cheque' | 'other';
  notes?: string;
  recordedBy?: { _id: string; name: string } | string;
  createdAt: string;
}

export interface Project {
  _id: string;
  name: string;
  description?: string;
  budgetAmount: number;
  currency: string;
  status: ProjectStatus;
  currentUserRole: ProjectRole;
  summary: ProjectSummary;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectLabourMember { _id: string; name: string; createdAt: string; }

export interface ProjectDetails extends Project {
  labourMembers: ProjectLabourMember[];
  members: Array<{ _id: string; role: ProjectRole; userId: { _id: string; name: string; email: string; username?: string } }>;
  recentTransactions: ProjectTransaction[];
}
