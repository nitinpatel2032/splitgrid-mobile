export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

const SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
  JPY: '¥',
  AUD: 'A$',
};

export const currencySymbol = (currency?: string) => SYMBOLS[currency || 'INR'] || currency || '₹';

export const formatMoney = (amount: number, currency = 'INR') =>
  `${currencySymbol(currency)}${amount.toFixed(2)}`;
