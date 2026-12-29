import { buildAccountStatsMap } from './networkGraphBuilder.js';

const RISK_DIMENSIONS = [
  'Circularity',
  'Layering',
  'Velocity',
  'Fan-In',
  'Fan-Out',
  'Volume',
];

export function buildRiskProfiles(transactions = [], detection = {}) {
  const accountStats = buildAccountStatsMap(transactions, detection);
  const alerts = detection?.alerts || [];
  const maxVolume = Math.max(1, ...Array.from(accountStats.values()).map((a) => a.totalVolume || 1));

  const profiles = [];

  for (const [accountId, stat] of accountStats.entries()) {
    const accountAlerts = alerts.filter((a) => (a.involved_account_ids || []).includes(accountId));

    const hasCircular = accountAlerts.some((a) => a.pattern_type === 'circular_transaction');
    const hasLayering = accountAlerts.some((a) => a.pattern_type === 'layering');
    const hasRapid = accountAlerts.some((a) => a.pattern_type === 'rapid_movement');
    const hasFanIn = accountAlerts.some((a) => a.pattern_type === 'fan_in');
    const hasFanOut = accountAlerts.some((a) => a.pattern_type === 'fan_out');

    const circularPts = hasCircular ? 32 : 0;
    const layeringPts = hasLayering ? 20 : 0;
    const velocityPts = hasRapid ? 24 : 0;
    const fanInPts = hasFanIn ? 18 : Math.min(10, stat.incomingCount * 2);
    const fanOutPts = hasFanOut ? 14 : Math.min(8, stat.outgoingCount * 2);
    const volumePts = Math.round((stat.totalVolume / maxVolume) * 14);

    const rawTotal = circularPts + layeringPts + velocityPts + fanInPts + fanOutPts + volumePts;
    const overallScore = Math.min(99, Math.max(stat.riskScore, rawTotal));

    const factors = [
      { factor: 'Circular Txn', points: circularPts, source: 'Rule-Based', active: hasCircular },
      { factor: 'High Velocity', points: velocityPts, source: 'Rule-Based', active: hasRapid },
      { factor: 'Layering Hops', points: layeringPts, source: 'Rule-Based', active: hasLayering },
      { factor: 'Fan-In Degree', points: fanInPts, source: 'Rule-Based', active: hasFanIn },
      { factor: 'Fan-Out Degree', points: fanOutPts, source: 'Rule-Based', active: hasFanOut },
      { factor: 'Tx Volume', points: volumePts, source: 'Statistical', active: volumePts >= 8 },
    ];

    const suspiciousPaths = accountAlerts.map((a) => ({
      patternType: a.pattern_type,
      severity: a.severity,
      explanation: a.short_explanation,
      transactionIds: a.supporting_transaction_ids || [],
      accounts: a.involved_account_ids || [],
    }));

    profiles.push({
      accountId,
      riskCategory: stat.riskCategory,
      overallScore,
      incomingAmount: stat.incomingAmount,
      outgoingAmount: stat.outgoingAmount,
      incomingCount: stat.incomingCount,
      outgoingCount: stat.outgoingCount,
      connectedAccounts: stat.connectedAccounts,
      patterns: stat.patterns,
      factors,
      suspiciousPaths,
      dimensionScores: [
        circularPts > 0 ? 90 : 10,
        layeringPts > 0 ? 75 : 10,
        velocityPts > 0 ? 85 : 15,
        hasFanIn ? 80 : Math.min(45, stat.incomingCount * 12),
        hasFanOut ? 70 : Math.min(45, stat.outgoingCount * 12),
        Math.round((stat.totalVolume / maxVolume) * 90),
      ],
    });
  }

  return profiles.sort((a, b) => b.overallScore - a.overallScore);
}

export function buildRiskHeatmapMatrix(profiles = []) {
  const topProfiles = profiles.slice(0, 14);
  const yLabels = topProfiles.map((p) => p.accountId);
  const xLabels = RISK_DIMENSIONS;

  const data = [];
  topProfiles.forEach((profile, yIdx) => {
    profile.dimensionScores.forEach((val, xIdx) => {
      data.push([xIdx, yIdx, val]);
    });
  });

  return { xLabels, yLabels, data };
}
