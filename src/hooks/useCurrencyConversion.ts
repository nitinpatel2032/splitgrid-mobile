import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { formatMoney } from '../utils/currency';

const DISPLAY_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD'] as const;

type LatestRates = {
  date: string;
  base: string;
  rates: Record<string, number>;
};

export function useCurrencyConversion() {
  const targetCurrency = useAuthStore((state) => state.user?.defaultCurrency || 'INR');
  const { data, isLoading } = useQuery({
    queryKey: ['exchange-rates', targetCurrency],
    queryFn: async (): Promise<LatestRates> => {
      const symbols = DISPLAY_CURRENCIES.filter((currency) => currency !== targetCurrency).join(',');
      const { data } = await axios.get<LatestRates>('https://api.frankfurter.dev/v1/latest', {
        params: { base: targetCurrency, symbols },
        timeout: 10000,
      });
      return { ...data, rates: { ...data.rates, [targetCurrency]: 1 } };
    },
    staleTime: 6 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 2,
  });

  const convertMinor = (amountMinor: number, sourceCurrency?: string): number | null => {
    const source = sourceCurrency || targetCurrency;
    if (source === targetCurrency) return amountMinor;
    const sourcePerTarget = data?.rates[source];
    if (!sourcePerTarget || !Number.isFinite(sourcePerTarget)) return null;
    return amountMinor / sourcePerTarget;
  };

  const formatDisplayMinor = (amountMinor: number, sourceCurrency?: string): string => {
    const converted = convertMinor(amountMinor, sourceCurrency);
    if (converted === null) return formatMoney(amountMinor / 100, sourceCurrency);
    return formatMoney(converted / 100, targetCurrency);
  };

  return {
    targetCurrency,
    ratesDate: data?.date,
    ratesAvailable: !!data,
    isLoading,
    convertMinor,
    formatDisplayMinor,
  };
}
