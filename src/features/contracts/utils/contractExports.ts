import { Alert, Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { currencySymbol } from '../../../utils/currency';
import { formatDateTime } from '../../../utils/dateTime';
import { exportPresetLabel, filterByExportDate, type ExportDatePreset } from '../../group/utils/groupExports';
import type { ContractTransaction } from '../types';

const escapeCsv = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""')}"`;
const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character] || character));

export async function exportContractCsv(name: string, currency: string, transactions: ContractTransaction[], preset: ExportDatePreset) {
  const items = filterByExportDate(transactions, preset);
  if (!items.length) return Alert.alert('Nothing to export', `No transactions were found for ${exportPresetLabel(preset).toLowerCase()}.`);
  const rows = items.map((item) => [item.date, item.type, item.expenseKind || '', item.paymentMethod || '', item.amount / 100, currency, item.purpose, item.category, item.paidTo, typeof item.recordedBy === 'object' ? item.recordedBy.name : '', item.notes].map(escapeCsv).join(','));
  await Share.share({ title: `${name} transactions.csv`, message: ['Date,Type,Expense Kind,Payment Method,Amount,Currency,Purpose,Category,Paid To,Recorded By,Notes', ...rows].join('\n') });
}

export async function exportContractPdf(name: string, client: string, currency: string, transactions: ContractTransaction[], preset: ExportDatePreset) {
  const items = filterByExportDate(transactions, preset);
  if (!items.length) return Alert.alert('Nothing to export', `No transactions were found for ${exportPresetLabel(preset).toLowerCase()}.`);
  const received = items.filter((item) => item.type === 'received').reduce((sum, item) => sum + item.amount, 0);
  const labourExpense = items.filter((item) => item.type === 'expense' && (item.expenseKind === 'labour' || item.labourMemberId)).reduce((sum, item) => sum + item.amount, 0);
  const otherExpense = items.filter((item) => item.type === 'expense' && item.expenseKind !== 'labour' && !item.labourMemberId).reduce((sum, item) => sum + item.amount, 0);
  const spent = labourExpense + otherExpense;
  const symbol = currencySymbol(currency);
  const rows = items.map((item) => `<tr><td>${escapeHtml(formatDateTime(item.date))}</td><td>${escapeHtml(item.type === 'expense' ? 'Spending' : 'Received')}</td><td>${escapeHtml(item.purpose)}</td><td>${escapeHtml(item.paidTo || '—')}</td><td>${escapeHtml(item.category)}</td><td style="text-align:right">${symbol}${(item.amount / 100).toFixed(2)}</td></tr>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Arial;color:#17201c;padding:28px}h1{margin-bottom:4px}.muted{color:#66736d}.summary{display:flex;gap:16px;margin:22px 0}.metric{border:1px solid #dce5e0;border-radius:10px;padding:12px;min-width:150px}.value{font-size:20px;font-weight:700}table{width:100%;border-collapse:collapse;font-size:11px}th,td{padding:9px;border-bottom:1px solid #dce5e0;text-align:left}th{background:#eef5f1}</style></head><body><h1>${escapeHtml(name)}</h1><div class="muted">${escapeHtml(client)} · ${escapeHtml(exportPresetLabel(preset))}</div><div class="summary"><div class="metric"><div class="muted">Received</div><div class="value">${symbol}${(received / 100).toFixed(2)}</div></div><div class="metric"><div class="muted">Labour expense</div><div class="value">${symbol}${(labourExpense / 100).toFixed(2)}</div></div><div class="metric"><div class="muted">Other expense</div><div class="value">${symbol}${(otherExpense / 100).toFixed(2)}</div></div><div class="metric"><div class="muted">Total spent</div><div class="value">${symbol}${(spent / 100).toFixed(2)}</div></div><div class="metric"><div class="muted">Current balance</div><div class="value">${symbol}${((received - spent) / 100).toFixed(2)}</div></div></div><table><thead><tr><th>Date</th><th>Type</th><th>Purpose</th><th>Person</th><th>Category</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
  const result = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(result.uri, { mimeType: 'application/pdf', dialogTitle: `${name} contract report` });
  else Alert.alert('Report created', result.uri);
}