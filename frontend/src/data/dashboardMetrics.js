export const MOCK_TRANSACTIONS = [
  { transaction_id: 'TXN001', timestamp: '2026-12-20T10:00:00Z', source_account: 'ACC_101', destination_account: 'ACC_102', amount: 50000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN002', timestamp: '2026-12-20T10:10:00Z', source_account: 'ACC_102', destination_account: 'ACC_103', amount: 48000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN003', timestamp: '2026-12-20T10:20:00Z', source_account: 'ACC_103', destination_account: 'ACC_101', amount: 46000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN004', timestamp: '2026-12-20T11:00:00Z', source_account: 'ACC_201', destination_account: 'ACC_202', amount: 25000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN005', timestamp: '2026-12-20T11:05:00Z', source_account: 'ACC_202', destination_account: 'ACC_203', amount: 24000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN006', timestamp: '2026-12-20T11:09:00Z', source_account: 'ACC_203', destination_account: 'ACC_204', amount: 23000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN007', timestamp: '2026-12-20T12:00:00Z', source_account: 'ACC_301', destination_account: 'ACC_300', amount: 15000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN008', timestamp: '2026-12-20T12:02:00Z', source_account: 'ACC_302', destination_account: 'ACC_300', amount: 18000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN009', timestamp: '2026-12-20T12:04:00Z', source_account: 'ACC_303', destination_account: 'ACC_300', amount: 17000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN010', timestamp: '2026-12-20T12:10:00Z', source_account: 'ACC_300', destination_account: 'ACC_304', amount: 25000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN011', timestamp: '2026-12-20T12:12:00Z', source_account: 'ACC_300', destination_account: 'ACC_305', amount: 24000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN012', timestamp: '2026-12-20T13:15:00Z', source_account: 'ACC_401', destination_account: 'ACC_402', amount: 12000, currency: 'INR', dataset_source: 'illustrative_mock' },
  { transaction_id: 'TXN013', timestamp: '2026-12-20T13:45:00Z', source_account: 'ACC_403', destination_account: 'ACC_404', amount: 8500, currency: 'INR', dataset_source: 'illustrative_mock' },
];

const PATTERN_LABELS = {
  circular_transaction: 'Circular',
  layering: 'Layering',
  rapid_movement: 'Rapid Movement',
  fan_in: 'Fan-In',
  fan_out: 'Fan-Out',
};

const SEVERITY_RANK = {
  low: 1,
  normal: 1,
  medium: 2,
  high: 3,
  critical: 4,
};

export function formatCurrency(amount, currency = 'INR') {
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: currency || 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);
  } catch {
    return `${currency || 'INR'} ${Number(amount || 0).toLocaleString()}`;
  }
}

export function formatCurrencyINR(amount) {
  return formatCurrency(amount, 'INR');
}

export function getCurrencySummary(transactions = []) {
  const currencies = Array.from(
    new Set(transactions.map((t) => String(t.currency || 'INR').toUpperCase()))
  );
  return {
    primaryCurrency: currencies[0] || 'INR',
    hasMixedCurrencies: currencies.length > 1,
    currencies,
  };
}

export function computeOverviewMetrics(transactions = [], detection = {}) {
  const alerts = detection?.alerts || [];
  const networks = detection?.networks || [];
  const totalTransactions = transactions.length || detection?.summary?.total_transactions || 0;

  const suspiciousTxIds = new Set();
  const accountHighestRisk = new Map();

  for (const tx of transactions) {
    if (tx.source_account && !accountHighestRisk.has(tx.source_account)) {
      accountHighestRisk.set(tx.source_account, 'low');
    }
    if (tx.destination_account && !accountHighestRisk.has(tx.destination_account)) {
      accountHighestRisk.set(tx.destination_account, 'low');
    }
  }

  for (const alert of alerts) {
    for (const txId of alert.supporting_transaction_ids || []) {
      suspiciousTxIds.add(txId);
    }
    const sev = String(alert.severity || 'medium').toLowerCase();
    for (const acc of alert.involved_account_ids || []) {
      const current = accountHighestRisk.get(acc) || 'low';
      if ((SEVERITY_RANK[sev] || 0) > (SEVERITY_RANK[current] || 0)) {
        accountHighestRisk.set(acc, sev);
      }
    }
  }

  let suspiciousAmount = 0;
  for (const tx of transactions) {
    if (suspiciousTxIds.has(tx.transaction_id)) {
      suspiciousAmount += Number(tx.amount) || 0;
    }
  }

  const riskCounts = { low: 0, medium: 0, high: 0, critical: 0 };
  for (const sev of accountHighestRisk.values()) {
    if (sev === 'critical') riskCounts.critical += 1;
    else if (sev === 'high') riskCounts.high += 1;
    else if (sev === 'medium') riskCounts.medium += 1;
    else riskCounts.low += 1;
  }

  const highRiskAccounts = riskCounts.high + riskCounts.critical;

  const riskDistribution = [
    { name: 'Low Risk', key: 'low', value: riskCounts.low, color: '#94A3B8' },
    { name: 'Medium Risk', key: 'medium', value: riskCounts.medium, color: '#FACC15' },
    { name: 'High Risk', key: 'high', value: riskCounts.high, color: '#FB923C' },
    { name: 'Critical Risk', key: 'critical', value: riskCounts.critical, color: '#F87171' },
  ];

  const patternCounts = {
    circular_transaction: 0,
    layering: 0,
    rapid_movement: 0,
    fan_in: 0,
    fan_out: 0,
  };

  for (const alert of alerts) {
    const key = alert.pattern_type;
    if (Object.hasOwn(patternCounts, key)) {
      patternCounts[key] += 1;
    }
  }

  const patternDistribution = Object.entries(PATTERN_LABELS).map(([key, label]) => ({
    key,
    pattern: label,
    count: patternCounts[key],
  }));

  // Group transactions into hourly time buckets for the activity timeline
  const buckets = new Map();
  for (const tx of transactions) {
    const dt = new Date(tx.timestamp);
    if (Number.isNaN(dt.getTime())) continue;
    const hourKey = `${String(dt.getUTCHours()).padStart(2, '0')}:00`;
    if (!buckets.has(hourKey)) {
      buckets.set(hourKey, { time: hourKey, totalVolume: 0, suspiciousVolume: 0, alerts: 0 });
    }
    const entry = buckets.get(hourKey);
    entry.totalVolume += 1;
    if (suspiciousTxIds.has(tx.transaction_id)) {
      entry.suspiciousVolume += 1;
    }
  }

  // Attribute each alert to the hour of its first supporting transaction
  const txMap = new Map(transactions.map((t) => [t.transaction_id, t]));
  for (const alert of alerts) {
    const firstTxId = alert.supporting_transaction_ids?.[0];
    const tx = firstTxId ? txMap.get(firstTxId) : null;
    const dt = tx ? new Date(tx.timestamp) : null;
    if (dt && !Number.isNaN(dt.getTime())) {
      const hourKey = `${String(dt.getUTCHours()).padStart(2, '0')}:00`;
      if (buckets.has(hourKey)) {
        buckets.get(hourKey).alerts += 1;
      }
    }
  }

  const timeline = Array.from(buckets.values()).sort((a, b) => a.time.localeCompare(b.time));

  return {
    kpis: {
      totalTransactions,
      suspiciousTransactions: suspiciousTxIds.size,
      highRiskAccounts,
      potentialMuleNetworks: networks.length,
      suspiciousAmount,
    },
    riskDistribution,
    patternDistribution,
    timeline,
    totalAccounts: accountHighestRisk.size,
  };
}
