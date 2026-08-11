export const EXPENSE_CATEGORIES = [
  { id: 'dining', label: 'Food', icon: '🍔' },
  { id: 'travel', label: 'Travel', icon: '✈️' },
  { id: 'groceries', label: 'Groceries', icon: '🛒' },
  { id: 'rent', label: 'Rent', icon: '🏠' },
  { id: 'utilities', label: 'Utilities', icon: '💡' },
  { id: 'healthcare', label: 'Healthcare', icon: '🩺' },
  { id: 'education', label: 'Education', icon: '🎓' },
  { id: 'shopping', label: 'Shopping', icon: '🛍️' },
  { id: 'subscriptions', label: 'Subscriptions', icon: '🔁' },
  { id: 'insurance', label: 'Insurance', icon: '🛡️' },
  { id: 'gifts', label: 'Gifts', icon: '🎁' },
  { id: 'pets', label: 'Pets', icon: '🐾' },
  { id: 'personal_care', label: 'Personal care', icon: '✨' },
  { id: 'entertainment', label: 'Entertainment', icon: '🍿' },
  { id: 'other', label: 'Other', icon: '📦' },
] as const;

export const EXPENSE_CATEGORY_LABELS = Object.fromEntries(
  EXPENSE_CATEGORIES.map((category) => [category.id, category.label]),
) as Record<string, string>;

export const EXPENSE_CATEGORY_ICONS = Object.fromEntries(
  EXPENSE_CATEGORIES.map((category) => [category.id, category.icon]),
) as Record<string, string>;

export const expenseCategoryDisplay = (category: string) => {
  const label = EXPENSE_CATEGORY_LABELS[category] || category;
  const icon = EXPENSE_CATEGORY_ICONS[category] || EXPENSE_CATEGORY_ICONS.other;
  return icon + ' ' + label;
};