import { Alert, Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { formatDate, formatTime } from '../../../utils/dateTime';

export type ExportDatePreset = 'all' | 'month' | '30d' | '90d';

export const exportPresetLabel = (preset: ExportDatePreset) => ({ all: 'All time', month: 'This month', '30d': 'Last 30 days', '90d': 'Last 90 days' }[preset]);

export function filterByExportDate<T extends { date?: string }>(items: T[], preset: ExportDatePreset): T[] {
  if (preset === 'all') return items;
  const now = new Date();
  const start = preset === 'month'
    ? new Date(now.getFullYear(), now.getMonth(), 1)
    : new Date(now.getTime() - (preset === '30d' ? 30 : 90) * 86400000);
  return items.filter((item) => item.date && new Date(item.date) >= start && new Date(item.date) <= now);
}

export async function exportGroupCsv(mockGroup: any, preset: ExportDatePreset = 'all') {
    try {
      const expenses = filterByExportDate(mockGroup.expenses || [], preset);
      if (expenses.length === 0) {
        Alert.alert('No Expenses', 'There are no expenses in this group to export.');
        return;
      }

      const headers = ['Description', 'Total Cost', 'Paid By', 'Your Share', 'Date', 'Category'];
      const rows = expenses.map((exp: any) => [
        `"${(exp.description || '').replace(/"/g, '""')}"`,
        (exp.amount / 100).toFixed(2),
        `"${(exp.payer || '').replace(/"/g, '""')}"`,
        (exp.myShare / 100).toFixed(2),
        exp.date || '',
        exp.category || 'other',
      ]);

      const csvContent = [headers.join(','), ...rows.map((row: any) => row.join(','))].join('\n');

      await Share.share({
        message: csvContent,
        title: `${mockGroup.name} Expense Ledger.csv`,
      });
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to export CSV');
    }
  
}

export async function exportGroupPdf(sourceGroup: any, mockBalances: any, groupCurrencySymbol: string, preset: ExportDatePreset = 'all') {
    try {
      const mockGroup = { ...sourceGroup, expenses: filterByExportDate(sourceGroup.expenses || [], preset) };
      const CATEGORY_LABELS: Record<string, string> = {
        dining: 'Food 🍔',
        travel: 'Travel ✈️',
        groceries: 'Groceries 🛒',
        rent: 'Rent 🏠',
        entertainment: 'Entertainment 🍿',
        other: 'Other 📦',
      };
      
      const catTotals: Record<string, number> = {};
      mockGroup.expenses?.forEach((exp: any) => {
        const cat = exp.category || 'other';
        catTotals[cat] = (catTotals[cat] || 0) + exp.amount;
      });

      const totalExpSum = Object.values(catTotals).reduce((sum, val) => sum + val, 0);

      const categoryBreakdownRows = Object.entries(catTotals).map(([cat, amount]) => {
        const label = CATEGORY_LABELS[cat] || cat;
        const percentage = totalExpSum > 0 ? (amount / totalExpSum) * 100 : 0;
        return `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left;">${label}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: 600;">${groupCurrencySymbol}${(amount / 100).toFixed(2)}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; color: #6B7280;">${percentage.toFixed(0)}%</td>
          </tr>
        `;
      }).join('');

      const balanceRows = (mockBalances.netBalances || []).map((nb: any) => {
        const isOwed = nb.balance >= 0;
        const valColor = isOwed ? '#10B981' : '#EF4444';
        const symbol = isOwed ? '+' : '';
        const statusText = isOwed ? 'Gets back' : 'Owes';
        return `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; font-weight: 500;">${nb.name}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: center; color: #6B7280;">${statusText}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: bold; color: ${valColor};">${symbol}${groupCurrencySymbol}${(nb.balance / 100).toFixed(2)}</td>
          </tr>
        `;
      }).join('');

      const debtRows = mockBalances.simplifiedDebts.length === 0 
        ? `<tr><td colspan="3" style="padding: 16px; text-align: center; color: #9CA3AF; font-style: italic;">Everything is fully settled! 🎉</td></tr>`
        : mockBalances.simplifiedDebts.map((debt: any) => `
          <tr>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; font-weight: 500;">${debt.fromName}</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: center; color: #6B7280;">owes</td>
            <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: bold; color: #EF4444;">${groupCurrencySymbol}${(debt.amount / 100).toFixed(2)} to ${debt.toName}</td>
          </tr>
        `).join('');

      const ledgerRows = (mockGroup.expenses || []).map((exp: any) => `
        <tr>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left;">${exp.date || '—'}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; font-weight: 500;">${exp.description}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; color: #4F46E5;">${CATEGORY_LABELS[exp.category] || exp.category}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: left; color: #4B5563;">${exp.payer}</td>
          <td style="padding: 10px; border-bottom: 1px solid #E5E7EB; text-align: right; font-weight: bold; color: #111827;">${groupCurrencySymbol}${(exp.amount / 100).toFixed(2)}</td>
        </tr>
      `).join('');

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>${mockGroup.name} Report</title>
          <style>
            body {
              font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
              color: #1F2937;
              padding: 24px;
              background-color: #ffffff;
            }
            .header-container {
              border-bottom: 3px solid #4F46E5;
              padding-bottom: 16px;
              margin-bottom: 24px;
            }
            .group-title {
              font-size: 28px;
              font-weight: bold;
              color: #111827;
              margin: 0;
            }
            .group-subtitle {
              font-size: 14px;
              color: #4F46E5;
              text-transform: uppercase;
              letter-spacing: 1px;
              font-weight: bold;
              margin-top: 4px;
              margin-bottom: 0;
            }
            .stats-grid {
              display: flex;
              justify-content: space-between;
              background-color: #F9FAFB;
              border: 1px solid #E5E7EB;
              border-radius: 8px;
              padding: 16px;
              margin-bottom: 24px;
            }
            .stat-box {
              flex: 1;
              text-align: center;
            }
            .stat-box:not(:last-child) {
              border-right: 1px solid #E5E7EB;
            }
            .stat-label {
              font-size: 11px;
              color: #6B7280;
              text-transform: uppercase;
              font-weight: bold;
              margin-bottom: 4px;
            }
            .stat-value {
              font-size: 20px;
              font-weight: bold;
              color: #111827;
            }
            .section-title {
              font-size: 18px;
              font-weight: bold;
              color: #111827;
              margin-top: 28px;
              margin-bottom: 12px;
              border-left: 4px solid #14B8A6;
              padding-left: 10px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 20px;
            }
            th {
              background-color: #F3F4F6;
              color: #374151;
              font-weight: bold;
              padding: 10px;
              font-size: 13px;
              border-bottom: 2px solid #E5E7EB;
            }
            .footer {
              text-align: center;
              font-size: 11px;
              color: #9CA3AF;
              margin-top: 40px;
              border-top: 1px solid #E5E7EB;
              padding-top: 12px;
            }
          </style>
        </head>
        <body>
          <div class="header-container">
            <h1 class="group-title">${mockGroup.name}</h1>
            <p class="group-subtitle">SplitGrid Spending & Balance Sheet Report</p>
          </div>

          <div class="stats-grid">
            <div class="stat-box">
              <p class="stat-label">Total Spending</p>
              <p class="stat-value">${groupCurrencySymbol}${(mockGroup.totalSpending / 100).toFixed(2)}</p>
            </div>
            <div class="stat-box">
              <p class="stat-label">Members Count</p>
              <p class="stat-value">${mockGroup.members?.length || 0}</p>
            </div>
            <div class="stat-box">
              <p class="stat-label">Report Date</p>
              <p class="stat-value">${formatDate(new Date())}</p>
            </div>
          </div>

          <h2 class="section-title">Member Net Balances</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Member</th>
                <th style="text-align: center;">Status</th>
                <th style="text-align: right;">Net Balance</th>
              </tr>
            </thead>
            <tbody>
              ${balanceRows}
            </tbody>
          </table>

          <h2 class="section-title">Simplified Debts</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Debtor</th>
                <th style="text-align: center;">Transit</th>
                <th style="text-align: right;">Settlement Amount</th>
              </tr>
            </thead>
            <tbody>
              ${debtRows}
            </tbody>
          </table>

          <h2 class="section-title">Category Spending Breakdown</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Category</th>
                <th style="text-align: right;">Spent Amount</th>
                <th style="text-align: right;">Share Percentage</th>
              </tr>
            </thead>
            <tbody>
              ${categoryBreakdownRows}
            </tbody>
          </table>

          <h2 class="section-title">Complete Transaction Ledger</h2>
          <table>
            <thead>
              <tr>
                <th style="text-align: left;">Date</th>
                <th style="text-align: left;">Description</th>
                <th style="text-align: left;">Category</th>
                <th style="text-align: left;">Paid By</th>
                <th style="text-align: right;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${ledgerRows}
            </tbody>
          </table>

          <div class="footer">
            Report automatically generated by SplitGrid on ${formatDate(new Date())} at ${formatTime(new Date())}
          </div>
        </body>
        </html>
      `;

      const pdfResult = await Print.printToFileAsync({ html: htmlContent });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdfResult.uri, {
          mimeType: 'application/pdf',
          dialogTitle: `${mockGroup.name} Balance Sheet Report`,
          UTI: 'com.adobe.pdf',
        });
      } else {
        Alert.alert('Download Completed', `PDF generated successfully at: ${pdfResult.uri}`);
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to generate PDF report');
    }
  
}
