export const CONTRACT_SPENDING_CATEGORIES = [
  'materials',
  'labour',
  'equipment',
  'transport',
  'subcontractor',
  'fees',
  'food',
  'other',
] as const;

export type ContractSpendingCategory = typeof CONTRACT_SPENDING_CATEGORIES[number];