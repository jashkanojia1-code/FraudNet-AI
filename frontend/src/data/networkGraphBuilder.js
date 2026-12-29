const SEVERITY_RANK = {
  normal: 0,
  low: 0,
  medium: 1,
  high: 2,
  critical: 3,
};

const SEVERITY_BASE_SCORE = {
  normal: 12,
  low: 18,
  medium: 54,
  high: 76,
  critical: 92,
};

export function buildAccountStatsMap(transactions = [], detection = {}) {
  const alerts = detection?.alerts || [];
  const accounts = new Map();

  function ensureAccount(id) {
    if (!accounts.has(id)) {
      accounts.set(id, {
        accountId: id,
        incomingAmount: 0,
        outgoingAmount: 0,
        incomingCount: 0,
        outgoingCount: 0,
        totalVolume: 0,
        connectedAccounts: new Set(),
        patterns: new Set(),
        alerts: [],
        riskCategory: 'normal',
        riskScore: 12,
        transactions: [],
      });
    }
    return accounts.get(id);
  }

  for (const tx of transactions) {
    const src = ensureAccount(tx.source_account);
    const dst = ensureAccount(tx.destination_account);
    const amount = Number(tx.amount) || 0;

    src.outgoingAmount += amount;
    src.outgoingCount += 1;
    src.totalVolume += amount;
    src.connectedAccounts.add(tx.destination_account);
    src.transactions.push({ ...tx, direction: 'outgoing' });

    dst.incomingAmount += amount;
    dst.incomingCount += 1;
    dst.totalVolume += amount;
    dst.connectedAccounts.add(tx.source_account);
    dst.transactions.push({ ...tx, direction: 'incoming' });
  }

  for (const alert of alerts) {
    const sev = String(alert.severity || 'medium').toLowerCase();
    for (const accId of alert.involved_account_ids || []) {
      const acc = ensureAccount(accId);
      acc.patterns.add(alert.pattern_type);
      acc.alerts.push(alert);
      if ((SEVERITY_RANK[sev] || 0) > (SEVERITY_RANK[acc.riskCategory] || 0)) {
        acc.riskCategory = sev;
      }
      const base = SEVERITY_BASE_SCORE[acc.riskCategory] || 18;
      acc.riskScore = Math.min(99, base + Math.max(0, acc.alerts.length - 1) * 4);
    }
  }

  const result = new Map();
  for (const [id, acc] of accounts.entries()) {
    result.set(id, {
      ...acc,
      connectedAccounts: Array.from(acc.connectedAccounts),
      patterns: Array.from(acc.patterns),
      transactions: acc.transactions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)),
    });
  }
  return result;
}

export function buildCytoscapeElements(transactions = [], detection = {}, filters = {}) {
  const {
    riskFilter = 'all',
    minAmount = 0,
    searchQuery = '',
    suspiciousOnly = false,
  } = filters;

  const accountStats = buildAccountStatsMap(transactions, detection);
  const alerts = detection?.alerts || [];

  const suspiciousTxMap = new Map();
  for (const alert of alerts) {
    const sev = String(alert.severity || 'medium').toLowerCase();
    for (const txId of alert.supporting_transaction_ids || []) {
      const existing = suspiciousTxMap.get(txId);
      if (!existing || (SEVERITY_RANK[sev] || 0) > (SEVERITY_RANK[existing.severity] || 0)) {
        suspiciousTxMap.set(txId, { severity: sev, patternType: alert.pattern_type });
      }
    }
  }

  const query = searchQuery.trim().toLowerCase();

  // First filter edges by amount and suspiciousOnly
  const filteredTxs = transactions.filter((tx) => {
    const amount = Number(tx.amount) || 0;
    if (amount < minAmount) return false;
    if (suspiciousOnly && !suspiciousTxMap.has(tx.transaction_id)) return false;
    return true;
  });

  // Determine which accounts pass riskFilter and searchQuery
  const matchingAccountIds = new Set();
  for (const [id, stat] of accountStats.entries()) {
    const matchesRisk =
      riskFilter === 'all' ||
      (riskFilter === 'high_critical' && (stat.riskCategory === 'high' || stat.riskCategory === 'critical')) ||
      stat.riskCategory === riskFilter;
    const matchesSearch = !query || id.toLowerCase().includes(query);
    if (matchesRisk && matchesSearch) {
      matchingAccountIds.add(id);
    }
  }

  const activeEdges = filteredTxs.filter((tx) => {
    if (riskFilter === 'all' && !query) return true;
    return matchingAccountIds.has(tx.source_account) || matchingAccountIds.has(tx.destination_account);
  });

  const activeNodeIds = new Set();
  for (const tx of activeEdges) {
    activeNodeIds.add(tx.source_account);
    activeNodeIds.add(tx.destination_account);
  }

  // Include isolated matching nodes if searching
  if (query) {
    for (const id of matchingAccountIds) activeNodeIds.add(id);
  }

  const maxVolume = Math.max(
    1,
    ...Array.from(activeNodeIds).map((id) => accountStats.get(id)?.totalVolume || 1)
  );
  const maxAmount = Math.max(1, ...activeEdges.map((tx) => Number(tx.amount) || 1));

  const nodes = Array.from(activeNodeIds).map((id) => {
    const stat = accountStats.get(id);
    const ratio = (stat?.totalVolume || 0) / maxVolume;
    const size = Math.round(30 + ratio * 22);
    return {
      data: {
        id,
        label: id,
        risk: stat?.riskCategory || 'normal',
        riskScore: stat?.riskScore || 12,
        totalVolume: stat?.totalVolume || 0,
        size,
      },
    };
  });

  const edges = activeEdges.map((tx) => {
    const susp = suspiciousTxMap.get(tx.transaction_id);
    const amount = Number(tx.amount) || 0;
    const width = Number((1.25 + (amount / maxAmount) * 2.5).toFixed(2));
    return {
      data: {
        id: tx.transaction_id,
        source: tx.source_account,
        target: tx.destination_account,
        amount,
        currency: tx.currency || 'INR',
        timestamp: tx.timestamp,
        isSuspicious: Boolean(susp),
        severity: susp?.severity || 'normal',
        patternType: susp?.patternType || null,
        width,
      },
    };
  });

  return { nodes, edges, accountStats };
}

export function buildCircularCycles(transactions = [], detection = {}) {
  const txById = new Map(transactions.map((t) => [t.transaction_id, t]));
  const circularAlerts = (detection?.alerts || []).filter(
    (a) => a.pattern_type === 'circular_transaction'
  );

  return circularAlerts.map((alert, idx) => {
    const hops = (alert.supporting_transaction_ids || [])
      .map((id) => txById.get(id))
      .filter(Boolean);

    const accounts = alert.involved_account_ids || [];
    const totalAmount = hops.reduce((sum, h) => sum + (Number(h.amount) || 0), 0);

    return {
      id: `CYCLE_${idx + 1}`,
      severity: alert.severity || 'critical',
      accounts,
      startAccount: hops[0]?.source_account || accounts[0] || 'Unknown',
      endAccount: hops[hops.length - 1]?.destination_account || accounts[0] || 'Unknown',
      cycleLength: hops.length || accounts.length,
      totalAmount,
      explanation: alert.short_explanation,
      hops,
    };
  });
}

export function buildSankeyData(transactions = [], detection = {}) {
  const alerts = detection?.alerts || [];
  const suspiciousTxIds = new Set(
    alerts.flatMap((a) => a.supporting_transaction_ids || [])
  );

  // Aggregate parallel transfers between same source -> target
  const edgeTotals = new Map();
  for (const tx of transactions) {
    const key = `${tx.source_account}__${tx.destination_account}`;
    const prev = edgeTotals.get(key) || {
      source: tx.source_account,
      target: tx.destination_account,
      value: 0,
      isSuspicious: false,
    };
    prev.value += Number(tx.amount) || 0;
    if (suspiciousTxIds.has(tx.transaction_id)) prev.isSuspicious = true;
    edgeTotals.set(key, prev);
  }

  // Break cycles cleanly for ECharts DAG requirement by renaming back-edge targets with " (return)"
  const adj = new Map();
  const nodeSet = new Set();
  const links = [];

  function createsCycle(src, dst) {
    if (src === dst) return true;
    const visited = new Set();
    const stack = [dst];
    while (stack.length > 0) {
      const curr = stack.pop();
      if (curr === src) return true;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const next of adj.get(curr) || []) {
        stack.push(next);
      }
    }
    return false;
  }

  for (const item of edgeTotals.values()) {
    const sourceName = item.source;
    let targetName = item.target;

    if (createsCycle(sourceName, targetName)) {
      targetName = `${item.target} (return)`;
    } else {
      if (!adj.has(sourceName)) adj.set(sourceName, []);
      adj.get(sourceName).push(targetName);
    }

    nodeSet.add(sourceName);
    nodeSet.add(targetName);

    links.push({
      source: sourceName,
      target: targetName,
      value: item.value,
      lineStyle: {
        color: item.isSuspicious ? '#FB923C' : '#3B82F6',
        opacity: item.isSuspicious ? 0.55 : 0.28,
      },
    });
  }

  const nodes = Array.from(nodeSet).map((name) => ({
    name,
    itemStyle: {
      color: name.endsWith('(return)') ? '#F87171' : '#27272A',
      borderColor: name.endsWith('(return)') ? '#7F1D1D' : '#52525B',
      borderWidth: 1,
    },
  }));

  return { nodes, links };
}
