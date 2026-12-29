export function buildVelocitySeries(transactions = [], granularity = 'hour', accountFilter = '') {
  const q = accountFilter.trim().toLowerCase();
  const buckets = new Map();

  for (const tx of transactions) {
    const dt = new Date(tx.timestamp);
    if (Number.isNaN(dt.getTime())) continue;

    let key;
    if (granularity === 'minute') {
      key = `${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}`;
    } else if (granularity === 'day') {
      key = dt.toISOString().slice(0, 10);
    } else {
      key = `${dt.toISOString().slice(0, 10)} ${String(dt.getUTCHours()).padStart(2, '0')}:00`;
    }

    if (!buckets.has(key)) {
      buckets.set(key, {
        bucket: key,
        count: 0,
        value: 0,
        incomingCount: 0,
        outgoingCount: 0,
      });
    }
    const entry = buckets.get(key);
    entry.count += 1;
    entry.value += Number(tx.amount) || 0;

    if (q) {
      if (tx.destination_account.toLowerCase().includes(q)) entry.incomingCount += 1;
      if (tx.source_account.toLowerCase().includes(q)) entry.outgoingCount += 1;
    } else {
      entry.incomingCount += 1;
      entry.outgoingCount += 1;
    }
  }

  const series = Array.from(buckets.values()).sort((a, b) => a.bucket.localeCompare(b.bucket));
  const avgCount = series.reduce((s, d) => s + d.count, 0) / Math.max(1, series.length);

  return series.map((d) => ({
    ...d,
    isSpike: d.count >= Math.max(3, avgCount * 1.6),
  }));
}

export function buildAnomalyScatterData(transactions = [], detection = {}) {
  const flaggedTxIds = new Set(
    (detection?.alerts || []).flatMap((a) => a.supporting_transaction_ids || [])
  );

  // Account activity count as local velocity proxy
  const accountActivity = new Map();
  for (const tx of transactions) {
    accountActivity.set(tx.source_account, (accountActivity.get(tx.source_account) || 0) + 1);
    accountActivity.set(tx.destination_account, (accountActivity.get(tx.destination_account) || 0) + 1);
  }

  return transactions.map((tx) => {
    const velocity = accountActivity.get(tx.source_account) || 1;
    const amount = Number(tx.amount) || 0;
    const isFlagged = flaggedTxIds.has(tx.transaction_id);
    return {
      transactionId: tx.transaction_id,
      source: tx.source_account,
      destination: tx.destination_account,
      timestamp: tx.timestamp,
      velocity,
      amount,
      isFlagged,
    };
  });
}

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function buildBehavioralHeatmap(transactions = [], metric = 'count') {
  const grid = Array.from({ length: 7 }, () => Array(24).fill(0));

  for (const tx of transactions) {
    const dt = new Date(tx.timestamp);
    if (Number.isNaN(dt.getTime())) continue;
    const day = dt.getUTCDay();
    const hour = dt.getUTCHours();
    grid[day][hour] += metric === 'volume' ? Number(tx.amount) || 0 : 1;
  }

  const data = [];
  let maxVal = 0;
  for (let d = 0; d < 7; d++) {
    for (let h = 0; h < 24; h++) {
      const val = grid[d][h];
      if (val > maxVal) maxVal = val;
      data.push([h, d, val]);
    }
  }

  return {
    xLabels: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}h`),
    yLabels: DAYS,
    data,
    maxVal: Math.max(1, maxVal),
  };
}

function computeFiveNumberSummary(values) {
  if (values.length === 0) return { stats: [0, 0, 0, 0, 0], outliers: [] };
  const sorted = [...values].sort((a, b) => a - b);
  const q = (p) => {
    const pos = (sorted.length - 1) * p;
    const base = Math.floor(pos);
    const rest = pos - base;
    return sorted[base + 1] !== undefined
      ? sorted[base] + rest * (sorted[base + 1] - sorted[base])
      : sorted[base];
  };
  const q1 = q(0.25);
  const med = q(0.5);
  const q3 = q(0.75);
  const iqr = q3 - q1;
  const lowFence = q1 - 1.5 * iqr;
  const highFence = q3 + 1.5 * iqr;
  const inliers = sorted.filter((v) => v >= lowFence && v <= highFence);
  const outliers = sorted.filter((v) => v < lowFence || v > highFence);

  return {
    stats: [
      inliers[0] ?? sorted[0],
      Math.round(q1),
      Math.round(med),
      Math.round(q3),
      inliers[inliers.length - 1] ?? sorted[sorted.length - 1],
    ],
    outliers,
  };
}

export function buildAmountBoxPlot(transactions = [], detection = {}) {
  const flaggedTxIds = new Set(
    (detection?.alerts || []).flatMap((a) => a.supporting_transaction_ids || [])
  );

  const flaggedAmounts = [];
  const unflaggedAmounts = [];

  for (const tx of transactions) {
    const amt = Number(tx.amount) || 0;
    if (flaggedTxIds.has(tx.transaction_id)) flaggedAmounts.push(amt);
    else unflaggedAmounts.push(amt);
  }

  const flaggedSummary = computeFiveNumberSummary(flaggedAmounts);
  const unflaggedSummary = computeFiveNumberSummary(unflaggedAmounts);

  return {
    categories: ['Flagged Txns', 'Unflagged Txns'],
    boxData: [flaggedSummary.stats, unflaggedSummary.stats],
    outliers: [
      ...flaggedSummary.outliers.map((v) => [0, v]),
      ...unflaggedSummary.outliers.map((v) => [1, v]),
    ],
  };
}

export function buildCumulativeMovement(transactions = [], accountFilter = '') {
  const sorted = [...transactions].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const q = accountFilter.trim().toLowerCase();

  let cumIn = 0;
  let cumOut = 0;

  return sorted.map((tx) => {
    const amt = Number(tx.amount) || 0;
    if (q) {
      if (tx.destination_account.toLowerCase().includes(q)) cumIn += amt;
      if (tx.source_account.toLowerCase().includes(q)) cumOut += amt;
    } else {
      cumIn += amt;
      cumOut += amt;
    }
    return {
      time: new Date(tx.timestamp).toISOString().slice(11, 16),
      txId: tx.transaction_id,
      cumIn,
      cumOut,
      net: cumIn - cumOut,
    };
  });
}

export function buildInterArrivalGaps(transactions = []) {
  const sorted = [...transactions].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const gaps = [];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const curr = sorted[i];
    const gapMin = Math.max(
      0,
      Math.round((new Date(curr.timestamp) - new Date(prev.timestamp)) / 60000)
    );
    gaps.push({
      pair: `${prev.transaction_id} → ${curr.transaction_id}`,
      gapMinutes: gapMin,
      isShort: gapMin <= 5,
    });
  }

  return gaps;
}

export function buildApproxRetention(transactions = []) {
  const byAccount = new Map();
  for (const tx of transactions) {
    if (!byAccount.has(tx.destination_account)) byAccount.set(tx.destination_account, { in: [], out: [] });
    if (!byAccount.has(tx.source_account)) byAccount.set(tx.source_account, { in: [], out: [] });
    byAccount.get(tx.destination_account).in.push(tx);
    byAccount.get(tx.source_account).out.push(tx);
  }

  const results = [];
  for (const [accountId, io] of byAccount.entries()) {
    if (io.in.length === 0 || io.out.length === 0) continue;
    const firstIn = Math.min(...io.in.map((t) => new Date(t.timestamp).getTime()));
    const firstOutAfter = io.out
      .map((t) => new Date(t.timestamp).getTime())
      .filter((t) => t >= firstIn)
      .sort((a, b) => a - b)[0];

    if (firstOutAfter === undefined) continue;
    const approxHoldMin = Math.round((firstOutAfter - firstIn) / 60000);
    const totalIn = io.in.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalOut = io.out.reduce((s, t) => s + (Number(t.amount) || 0), 0);

    results.push({
      accountId,
      approxHoldMin,
      totalIn,
      totalOut,
      retentionRatioPct: totalIn > 0 ? Math.max(0, Math.round(((totalIn - totalOut) / totalIn) * 100)) : 0,
    });
  }

  return results.sort((a, b) => a.approxHoldMin - b.approxHoldMin);
}

export function buildBurstDetections(transactions = []) {
  const byAccount = new Map();
  for (const tx of transactions) {
    for (const acc of [tx.source_account, tx.destination_account]) {
      if (!byAccount.has(acc)) byAccount.set(acc, []);
      byAccount.get(acc).push(tx);
    }
  }

  const bursts = [];
  for (const [accountId, txs] of byAccount.entries()) {
    if (txs.length < 3) continue;
    const sorted = [...txs].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const spanMin = Math.max(
      1,
      Math.round(
        (new Date(sorted[sorted.length - 1].timestamp) - new Date(sorted[0].timestamp)) / 60000
      )
    );
    const totalAmount = sorted.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const baselinePerHour = 1.5;
    const ratePerHour = (sorted.length / spanMin) * 60;
    const magnitude = Number((ratePerHour / baselinePerHour).toFixed(1));

    if (magnitude >= 2) {
      bursts.push({
        accountId,
        windowLabel: `${spanMin} min`,
        txCount: sorted.length,
        totalAmount,
        baseline: `${baselinePerHour}/hr`,
        magnitude: `${magnitude}x`,
      });
    }
  }

  return bursts.sort((a, b) => b.txCount - a.txCount);
}
