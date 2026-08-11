export type ContractRole = 'owner' | 'manager' | 'accountant' | 'viewer';
export type ContractStatus = 'draft' | 'active' | 'on_hold' | 'completed';

export interface ContractSummary {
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

export interface ContractTransaction {
  _id: string;
  contractId: string;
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

export interface Contract {
  _id: string;
  name: string;
  clientName: string;
  reference?: string;
  description?: string;
  budgetAmount: number;
  currency: string;
  status: ContractStatus;
  currentUserRole: ContractRole;
  summary: ContractSummary;
  createdAt: string;
  updatedAt: string;
}

export interface ContractLabourMember { _id: string; name: string; createdAt: string; }

export interface ContractDetails extends Contract {
  labourMembers: ContractLabourMember[];
  members: Array<{ _id: string; role: ContractRole; userId: { _id: string; name: string; email: string; username?: string } }>;
  recentTransactions: ContractTransaction[];
}
