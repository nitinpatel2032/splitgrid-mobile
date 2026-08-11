import { currencySymbol } from '../../../utils/currency';

export const formatContractMoney = (minor: number, currency: string) =>
  currencySymbol(currency) + (minor / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });