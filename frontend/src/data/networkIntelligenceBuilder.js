import { buildAccountStatsMap } from './networkGraphBuilder.js';

const COMMUNITY_PALETTE = [
  '#3B82F6', // Muted blue
  '#FB923C', // Amber/orange
  '#A78BFA', // Muted violet
  '#2DD4BF', // Muted teal
  '#FACC15', // Muted yellow
  '#94A3B8', // Slate
];

export function filterTransactionsForAnalytics(transactions = [], detection = {}, filters = {}) {
  const {
    accountId = '',
    riskLevel = 'all',
    patternType = 'all',
    startDate = '',
    endDate = '',
    minAmount = '',
    maxAmount = '',
  } = filters;

  const accountStats = buildAccountStatsMap(transactions, detection);
  const alerts = detection?.alerts || [];
  const query = accountId.trim().toLowerCase();

  const patternTxIds =
    patternType === 'all'
      ? null
      : new Set(
          alerts
            .filter((a) => a.pattern_type === patternType)
            .flatMap((a) => a.supporting_transaction_ids || [])
        );

  const minAmt = minAmount !== '' ? Number(minAmount) : null;
  const maxAmt = maxAmount !== '' ? Number(maxAmount) : null;
  const startMs = startDate ? new Date(`${startDate}T00:00:00Z`).getTime() : null;
  const endMs = endDate ? new Date(`${endDate}T23:59:59Z`).getTime() : null;

  return transactions.filter((tx) => {
    const amount = Number(tx.amount) || 0;
    if (minAmt !== null && amount < minAmt) return false;
    if (maxAmt !== null && amount > maxAmt) return false;

    const ts = new Date(tx.timestamp).getTime();
    if (startMs !== null && ts < startMs) return false;
    if (endMs !== null && ts > endMs) return false;

    if (patternTxIds && !patternTxIds.has(tx.transaction_id)) return false;

    if (query) {
      const srcMatch = tx.source_account.toLowerCase().includes(query);
      const dstMatch = tx.destination_account.toLowerCase().includes(query);
      if (!srcMatch && !dstMatch) return false;
    }

    if (riskLevel !== 'all') {
      const srcRisk = accountStats.get(tx.source_account)?.riskCategory || 'normal';
      const dstRisk = accountStats.get(tx.destination_account)?.riskCategory || 'normal';
      if (srcRisk !== riskLevel && dstRisk !== riskLevel) return false;
    }

    return true;
  });
}

export function buildCommunityAnalysis(transactions = [], detection = {}) {
  const accountStats = buildAccountStatsMap(transactions, detection);
  const adj = new Map();

  for (const accId of accountStats.keys()) {
    adj.set(accId, new Set());
  }
  for (const tx of transactions) {
    if (!adj.has(tx.source_account)) adj.set(tx.source_account, new Set());
    if (!adj.has(tx.destination_account)) adj.set(tx.destination_account, new Set());
    adj.get(tx.source_account).add(tx.destination_account);
    adj.get(tx.destination_account).add(tx.source_account);
  }

  // Connected-component community detection (deterministic graph grouping)
  const visited = new Set();
  const communities = [];
  const accountToCommunity = new Map();

  for (const node of adj.keys()) {
    if (visited.has(node)) continue;
    const queue = [node];
    const members = [];
    visited.add(node);

    while (queue.length > 0) {
      const curr = queue.shift();
      members.push(curr);
      for (const nbr of adj.get(curr) || []) {
        if (!visited.has(nbr)) {
          visited.add(nbr);
          queue.push(nbr);
        }
      }
    }

    const commIndex = communities.length;
    const commId = `COMM_${commIndex + 1}`;
    const color = COMMUNITY_PALETTE[commIndex % COMMUNITY_PALETTE.length];
    const memberSet = new Set(members);

    let internalEdges = 0;
    let externalEdges = 0;
    let totalVolume = 0;

    for (const tx of transactions) {
      const inSrc = memberSet.has(tx.source_account);
      const inDst = memberSet.has(tx.destination_account);
      if (inSrc && inDst) {
        internalEdges += 1;
        totalVolume += Number(tx.amount) || 0;
      } else if (inSrc || inDst) {
        externalEdges += 1;
      }
    }

    const n = members.length;
    const maxDirectedEdges = n > 1 ? n * (n - 1) : 1;
    const density = Number((internalEdges / maxDirectedEdges).toFixed(3));

    const riskCounts = { critical: 0, high: 0, medium: 0, normal: 0 };
    let scoreSum = 0;
    for (const m of members) {
      const stat = accountStats.get(m);
      const cat = stat?.riskCategory || 'normal';
      if (cat === 'critical') riskCounts.critical += 1;
      else if (cat === 'high') riskCounts.high += 1;
      else if (cat === 'medium') riskCounts.medium += 1;
      else riskCounts.normal += 1;
      scoreSum += stat?.riskScore || 12;
      accountToCommunity.set(m, { commId, color });
    }

    communities.push({
      id: commId,
      color,
      members,
      size: n,
      internalEdges,
      externalEdges,
      density,
      totalVolume,
      avgRiskScore: Math.round(scoreSum / Math.max(1, n)),
      highRiskCount: riskCounts.critical + riskCounts.high,
      riskCounts,
    });
  }

  return {
    communities: communities.sort((a, b) => b.size - a.size || b.totalVolume - a.totalVolume),
    accountToCommunity,
    accountStats,
  };
}

export function buildCentralityMetrics(transactions = [], detection = {}, accountToCommunity = new Map()) {
  const accountStats = buildAccountStatsMap(transactions, detection);
  const nodes = Array.from(accountStats.keys());
  const n = nodes.length;
  if (n === 0) return [];

  const undirAdj = new Map(nodes.map((id) => [id, new Set()]));
  for (const tx of transactions) {
    undirAdj.get(tx.source_account)?.add(tx.destination_account);
    undirAdj.get(tx.destination_account)?.add(tx.source_account);
  }

  // 1. Degree & Closeness Centrality
  const degreeMap = new Map();
  const closenessMap = new Map();

  for (const s of nodes) {
    const deg = undirAdj.get(s).size;
    degreeMap.set(s, n > 1 ? Number((deg / (n - 1)).toFixed(3)) : 0);

    // BFS shortest paths for closeness
    const dist = new Map([[s, 0]]);
    const queue = [s];
    while (queue.length > 0) {
      const u = queue.shift();
      for (const v of undirAdj.get(u)) {
        if (!dist.has(v)) {
          dist.set(v, dist.get(u) + 1);
          queue.push(v);
        }
      }
    }
    const reachable = dist.size - 1;
    const totalDist = Array.from(dist.values()).reduce((a, b) => a + b, 0);
    const closeness =
      totalDist > 0 && n > 1 ? (reachable / totalDist) * (reachable / (n - 1)) : 0;
    closenessMap.set(s, Number(closeness.toFixed(3)));
  }

  // 2. Betweenness Centrality (Brandes algorithm on undirected graph)
  const betweennessMap = new Map(nodes.map((id) => [id, 0]));
  for (const s of nodes) {
    const stack = [];
    const pred = new Map(nodes.map((id) => [id, []]));
    const sigma = new Map(nodes.map((id) => [id, 0]));
    sigma.set(s, 1);
    const dist = new Map(nodes.map((id) => [id, -1]));
    dist.set(s, 0);
    const queue = [s];

    while (queue.length > 0) {
      const v = queue.shift();
      stack.push(v);
      for (const w of undirAdj.get(v)) {
        if (dist.get(w) < 0) {
          queue.push(w);
          dist.set(w, dist.get(v) + 1);
        }
        if (dist.get(w) === dist.get(v) + 1) {
          sigma.set(w, sigma.get(w) + sigma.get(v));
          pred.get(w).push(v);
        }
      }
    }

    const delta = new Map(nodes.map((id) => [id, 0]));
    while (stack.length > 0) {
      const w = stack.pop();
      for (const v of pred.get(w)) {
        const coeff = (sigma.get(v) / (sigma.get(w) || 1)) * (1 + delta.get(w));
        delta.set(v, delta.get(v) + coeff);
      }
      if (w !== s) {
        betweennessMap.set(w, betweennessMap.get(w) + delta.get(w));
      }
    }
  }
  const normFactor = n > 2 ? (n - 1) * (n - 2) : 1;
  for (const id of nodes) {
    betweennessMap.set(id, Number((betweennessMap.get(id) / normFactor).toFixed(3)));
  }

  // 3. Eigenvector Centrality (25 power iterations)
  let eigen = new Map(nodes.map((id) => [id, 1 / Math.sqrt(n)]));
  for (let iter = 0; iter < 25; iter++) {
    const next = new Map(nodes.map((id) => [id, 0]));
    for (const u of nodes) {
      for (const v of undirAdj.get(u)) {
        next.set(u, next.get(u) + eigen.get(v));
      }
    }
    const norm = Math.sqrt(Array.from(next.values()).reduce((s, val) => s + val * val, 0)) || 1;
    for (const id of nodes) next.set(id, next.get(id) / norm);
    eigen = next;
  }

  return nodes.map((id) => {
    const stat = accountStats.get(id);
    const comm = accountToCommunity.get(id);
    return {
      accountId: id,
      degree: degreeMap.get(id) || 0,
      betweenness: betweennessMap.get(id) || 0,
      closeness: closenessMap.get(id) || 0,
      eigenvector: Number((eigen.get(id) || 0).toFixed(3)),
      incomingCount: stat?.incomingCount || 0,
      outgoingCount: stat?.outgoingCount || 0,
      riskScore: stat?.riskScore || 12,
      riskCategory: stat?.riskCategory || 'normal',
      communityId: comm?.commId || 'COMM_1',
    };
  });
}

export function buildTemporalSlices(transactions = []) {
  const sorted = [...transactions].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  if (sorted.length === 0) return [];

  return sorted.map((tx, idx) => {
    const cumulative = sorted.slice(0, idx + 1);
    const counts = new Map();
    for (const item of cumulative) {
      counts.set(item.source_account, (counts.get(item.source_account) || 0) + 1);
      counts.set(item.destination_account, (counts.get(item.destination_account) || 0) + 1);
    }
    const spikeAccounts = Array.from(counts.entries())
      .filter(([, count]) => count >= 3)
      .map(([id]) => id);

    return {
      step: idx + 1,
      timestamp: tx.timestamp,
      latestTx: tx,
      transactions: cumulative,
      spikeAccounts,
    };
  });
}
