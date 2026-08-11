export type SplitType = 'EQUAL' | 'EXACT' | 'PERCENTAGE';

export interface ExpenseMember { id: string; name: string; email?: string; isGuest?: boolean; memberType?: 'user' | 'guest' }
export interface ExpenseGroup { _id: string; name: string; baseCurrency?: string; memberCount: number }
export interface ExpenseGroupDetails {
  baseCurrency?: string;
  members: ExpenseMember[];
  isClosed?: boolean;
  currentUserRole?: 'owner' | 'admin' | 'member' | 'viewer';
  defaultSplit?: {
    method: 'equal' | 'percentage' | 'shares';
    participants: Array<{ userId: string; value?: number }>;
  };
}
export interface EditableExpense {
  description: string; totalAmount: number; groupId?: string; splitMethod: string;
  category?: string; receiptUrl?: string; date?: string;
  payers?: Array<{ userId: any }>;
  participants?: Array<{
    userId: string | { _id?: string; id?: string };
    amountOwed: number;
    splitDetail?: number;
  }>;
}
