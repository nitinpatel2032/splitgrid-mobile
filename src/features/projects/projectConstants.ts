export const PROJECT_SPENDING_CATEGORIES = [
  'materials',
  'labour',
  'equipment',
  'transport',
  'fees',
  'food',
  'other',
] as const;

export type ProjectSpendingCategory = typeof PROJECT_SPENDING_CATEGORIES[number];
