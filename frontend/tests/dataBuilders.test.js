import assert from 'node:assert/strict';
import test from 'node:test';
import { computeOverviewMetrics, MOCK_TRANSACTIONS } from '../src/data/dashboardMetrics.js';
import {
  buildAccountStatsMap,
  buildCircularCycles,
  buildCytoscapeElements,
  buildSankeyData,
} from '../src/data/networkGraphBuilder.js';
import {
  buildFanHubs,
  buildLayeringChains,
  buildRapidMovementEvents,
} from '../src/data/patternAnalysisBuilder.js';
import { buildRiskHeatmapMatrix, buildRiskProfiles } from '../src/data/riskAnalysisBuilder.js';
import { MOCK_DETECTION } from '../src/mockData.js';

test('computeOverviewMetrics computes KPIs, timeline, risk, and 5 patterns', () => {
  const result = computeOverviewMetrics(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.equal(result.kpis.totalTransactions, 13);
  assert.equal(result.kpis.potentialMuleNetworks, 3);
  assert.ok(result.kpis.suspiciousTransactions > 0);
  assert.ok(result.kpis.suspiciousAmount > 0);
  assert.equal(result.patternDistribution.length, 5);
  assert.ok(result.timeline.length > 0);
});

test('computeOverviewMetrics handles empty dataset without fabricating alerts', () => {
  const result = computeOverviewMetrics([], { summary: { total_transactions: 0 }, networks: [], alerts: [] });
  assert.equal(result.kpis.totalTransactions, 0);
  assert.equal(result.kpis.suspiciousTransactions, 0);
  assert.equal(result.kpis.highRiskAccounts, 0);
  assert.equal(result.kpis.suspiciousAmount, 0);
  assert.equal(result.timeline.length, 0);
});

test('buildCytoscapeElements filters by risk, minAmount, and suspiciousOnly', () => {
  const all = buildCytoscapeElements(MOCK_TRANSACTIONS, MOCK_DETECTION, {});
  assert.ok(all.nodes.length >= 10);
  assert.equal(all.edges.length, 13);

  const highOnly = buildCytoscapeElements(MOCK_TRANSACTIONS, MOCK_DETECTION, {
    riskFilter: 'critical',
    suspiciousOnly: true,
  });
  assert.ok(highOnly.nodes.length < all.nodes.length);
  assert.ok(highOnly.edges.every((e) => e.data.isSuspicious));
});

test('buildCircularCycles and buildSankeyData handle cycles safely', () => {
  const cycles = buildCircularCycles(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.equal(cycles.length, 1);
  assert.equal(cycles[0].cycleLength, 3);

  const sankey = buildSankeyData(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.ok(sankey.nodes.some((n) => n.name.endsWith('(return)')));
  assert.ok(sankey.links.length > 0);
});

test('patternAnalysisBuilder extracts layering, fan hubs, and rapid movement', () => {
  const chains = buildLayeringChains(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.equal(chains.length, 1);
  assert.equal(chains[0].source, 'ACC_201');
  assert.equal(chains[0].destination, 'ACC_204');
  assert.equal(chains[0].hopCount, 3);

  const hubs = buildFanHubs(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.equal(hubs.length, 1);
  assert.equal(hubs[0].hubId, 'ACC_300');
  assert.equal(hubs[0].incomingAccounts.length, 3);
  assert.equal(hubs[0].outgoingAccounts.length, 2);

  const rapid = buildRapidMovementEvents(MOCK_TRANSACTIONS);
  assert.ok(rapid.length > 0);
  assert.ok(rapid.some((e) => e.accountId === 'ACC_300'));
});

test('riskAnalysisBuilder produces sorted profiles and heatmap matrix', () => {
  const stats = buildAccountStatsMap(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.ok(stats.has('ACC_101'));

  const profiles = buildRiskProfiles(MOCK_TRANSACTIONS, MOCK_DETECTION);
  assert.ok(profiles.length > 0);
  assert.ok(profiles[0].overallScore >= profiles[profiles.length - 1].overallScore);

  const matrix = buildRiskHeatmapMatrix(profiles);
  assert.equal(matrix.xLabels.length, 6);
  assert.ok(matrix.yLabels.length > 0);
  assert.equal(matrix.data.length, matrix.yLabels.length * 6);
});
