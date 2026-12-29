import { formatCurrencyINR } from './dashboardMetrics';

function escapeCsv(val) {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportInvestigationsCSV(profiles = [], caseState = {}, investigator = {}, dataMode = 'mock') {
  const headers = [
    'Account ID',
    'Risk Score',
    'Risk Category',
    'Patterns',
    'Incoming Amount (INR)',
    'Outgoing Amount (INR)',
    'Investigation Status',
    'Investigator Notes',
    'Reviewed By',
    'Dataset Mode',
  ];

  const rows = profiles.map((p) => {
    const entry = caseState[p.accountId] || {};
    return [
      p.accountId,
      p.overallScore,
      p.riskCategory,
      p.patterns.join('; '),
      p.incomingAmount,
      p.outgoingAmount,
      entry.status || 'Pending Review',
      entry.notes || '',
      investigator?.name || 'Investigator',
      dataMode === 'mock' ? 'Illustrative Mock' : 'Live API',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `fraudnet-investigation-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function openPrintableAccountReport(profile, caseEntry = {}, investigator = {}, dataMode = 'mock') {
  if (!profile) return;

  const status = caseEntry.status || 'Pending Review';
  const notes = caseEntry.notes || 'No investigator notes recorded.';
  const generatedAt = new Date().toLocaleString();

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>FraudNet AI — Investigation Report (${profile.accountId})</title>
  <style>
    body { font-family: Inter, system-ui, sans-serif; color: #111827; margin: 32px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 4px; }
    .meta { font-size: 12px; color: #6b7280; margin-bottom: 20px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .card { border: 1px solid #d1d5db; border-radius: 6px; padding: 10px 12px; }
    .label { font-size: 11px; color: #6b7280; text-transform: uppercase; }
    .val { font-size: 15px; font-weight: 600; font-family: monospace; margin-top: 2px; }
    h2 { font-size: 14px; margin: 18px 0 8px; border-bottom: 1px solid #e5e7eb; padding-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border-bottom: 1px solid #e5e7eb; padding: 6px 8px; text-align: left; }
    .note { background: #f9fafb; border: 1px solid #e5e7eb; padding: 10px; border-radius: 6px; font-size: 12px; }
    .disclaimer { margin-top: 24px; font-size: 11px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 10px; }
  </style>
</head>
<body>
  <h1>FraudNet AI — Account Investigation Report</h1>
  <div class="meta">
    Account: <strong>${profile.accountId}</strong> · Generated: ${generatedAt} · Investigator: ${investigator?.name || 'Investigator'} · Data Mode: ${dataMode === 'mock' ? 'Illustrative Mock' : 'Live API'}
  </div>

  <div class="grid">
    <div class="card"><div class="label">Risk Score</div><div class="val">${profile.overallScore}/100 (${profile.riskCategory.toUpperCase()})</div></div>
    <div class="card"><div class="label">Status</div><div class="val">${status}</div></div>
    <div class="card"><div class="label">Total Inflow</div><div class="val">${formatCurrencyINR(profile.incomingAmount)}</div></div>
    <div class="card"><div class="label">Total Outflow</div><div class="val">${formatCurrencyINR(profile.outgoingAmount)}</div></div>
  </div>

  <h2>Detected Suspicious Patterns</h2>
  <table>
    <thead><tr><th>Pattern</th><th>Severity</th><th>Transactions</th><th>Indicator Explanation</th></tr></thead>
    <tbody>
      ${
        profile.suspiciousPaths.length === 0
          ? '<tr><td colspan="4">No suspicious patterns flagged.</td></tr>'
          : profile.suspiciousPaths
              .map(
                (p) =>
                  `<tr><td>${p.patternType}</td><td>${p.severity}</td><td>${p.transactionIds.join(', ')}</td><td>${p.explanation}</td></tr>`
              )
              .join('')
      }
    </tbody>
  </table>

  <h2>Connected Accounts</h2>
  <p style="font-family: monospace; font-size: 12px;">${profile.connectedAccounts.join(', ') || 'None'}</p>

  <h2>Investigator Notes</h2>
  <div class="note">${notes}</div>

  <div class="disclaimer">
    Disclaimer: FraudNet AI flags suspicious transaction patterns and risk indicators for human review. This report is not automated proof of financial fraud.
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'noopener,noreferrer');
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}
