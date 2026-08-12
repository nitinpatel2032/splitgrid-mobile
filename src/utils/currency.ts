export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

const SYMBOLS: Record<string, string> = {
  INR: '\u20B9',
  USD: '$',
  EUR: '\u20AC',
  GBP: '\u00A3',
  JPY: '\u00A5',
  AUD: 'A$',
};

export const currencySymbol = (currency?: string) => SYMBOLS[currency || 'INR'] || currency || '\u20B9';

export const currencyLabel = (currency?: string) => {
  const code = currency || 'INR';
  return `${currencySymbol(code)} ${code}`;
};

export const formatMoney = (amount: number, currency = 'INR') =>
  `${currencySymbol(currency)}${amount.toFixed(2)}`;