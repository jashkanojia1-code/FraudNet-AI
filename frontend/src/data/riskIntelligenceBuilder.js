import { buildAccountStatsMap } from './networkGraphBuilder.js';

export function buildRiskMatrixRows(transactions = [], detection = {}, centralityRows = []) {
  const accountStats = buildAccountStatsMap(transactions, detection);
  const centMap = new Map(centralityRows.map((c) => [c.accountId, c]));

  const rows = [];
  for (const [accountId, stat] of accountStats.entries()) {
    const cent = centMap.get(accountId);
    const velocity = stat.incomingCount + stat.outgoingCount;
    const rawAnomaly = Math.min(0.99, Math.max(0.05, Number((stat.riskScore / 100).toFixed(2))));

    rows.push({
      accountId,
      riskScore: stat.riskScore,
      riskCategory: stat.riskCategory,
      volume: stat.totalVolume,
      connectivity: stat.connectedAccounts.length,
      velocity,
      patternCount: stat.patterns.length,
      betweenness: cent?.betweenness ?? 0,
      degree: cent?.degree ?? 0,
      anomalyScore: rawAnomaly,
      isFlagged: stat.patterns.length > 0,
    });
  }

  return rows.sort((a, b) => b.riskScore - a.riskScore);
}

export function buildIllustrativeShapWaterfall(row) {
  if (!row) return null;

  const baseValue = 0.22;
  const contributions = [
    {
      feature: 'Circular Indicator',
      value: row.isFlagged && row.riskCategory === 'critical' ? 0.28 : -0.04,
    },
    {
      feature: 'Tx Velocity',
      value: row.velocity >= 4 ? 0.19 : -0.03,
    },
    {
      feature: 'Connected Accounts',
      value: row.connectivity >= 3 ? 0.14 : -0.02,
    },
    {
      feature: 'Network Centrality',
      value: row.betweenness >= 0.2 ? 0.11 : -0.02,
    },
    {
      feature: 'Tx Volume',
      value: row.volume >= 50000 ? 0.08 : -0.01,
    },
  ];

  const finalOutput = Number(
    Math.min(0.99, Math.max(0.01, baseValue + contributions.reduce((s, c) => s + c.value, 0))).toFixed(2)
  );

  return {
    isIllustrative: true,
    baseValue,
    contributions,
    finalOutput,
  };
}

export function buildAnomalyHistogram(rows = [], threshold = 0.65) {
  const bins = [
    { label: '0.0–0.2', min: 0, max: 0.2, normal: 0, flagged: 0 },
    { label: '0.2–0.4', min: 0.2, max: 0.4, normal: 0, flagged: 0 },
    { label: '0.4–0.6', min: 0.4, max: 0.6, normal: 0, flagged: 0 },
    { label: '0.6–0.8', min: 0.6, max: 0.8, normal: 0, flagged: 0 },
    { label: '0.8–1.0', min: 0.8, max: 1.01, normal: 0, flagged: 0 },
  ];

  for (const r of rows) {
    const bin = bins.find((b) => r.anomalyScore >= b.min && r.anomalyScore < b.max) || bins[0];
    if (r.isFlagged) bin.flagged += 1;
    else bin.normal += 1;
  }

  return { bins, threshold };
}
