export function buildLayeringChains(transactions = [], detection = {}) {
  const txById = new Map(transactions.map((t) => [t.transaction_id, t]));
  const layeringAlerts = (detection?.alerts || []).filter((a) => a.pattern_type === 'layering');

  return layeringAlerts.map((alert, idx) => {
    const hops = (alert.supporting_transaction_ids || [])
      .map((id) => txById.get(id))
      .filter(Boolean)
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    const accounts = alert.involved_account_ids || [];
    const source = hops[0]?.source_account || accounts[0] || 'Unknown';
    const destination = hops[hops.length - 1]?.destination_account || accounts[accounts.length - 1] || 'Unknown';
    const intermediaries = accounts.filter((a) => a !== source && a !== destination);

    const hopDetails = hops.map((hop, i) => {
      const prev = i > 0 ? hops[i - 1] : null;
      const deltaMinutes = prev
        ? Math.max(0, Math.round((new Date(hop.timestamp) - new Date(prev.timestamp)) / 60000))
        : 0;
      return {
        ...hop,
        step: i + 1,
        deltaMinutes,
      };
    });

    const initialAmount = Number(hops[0]?.amount) || 0;
    const finalAmount = Number(hops[hops.length - 1]?.amount) || 0;
    const retentionPct = initialAmount > 0 ? Math.round((finalAmount / initialAmount) * 100) : 0;

    return {
      id: `LAYER_${idx + 1}`,
      severity: alert.severity || 'medium',
      source,
      intermediaries,
      destination,
      hopCount: hops.length || Math.max(0, accounts.length - 1),
      initialAmount,
      finalAmount,
      retentionPct,
      explanation: alert.short_explanation,
      hops: hopDetails,
    };
  });
}

export function buildFanHubs(transactions = [], detection = {}) {
  const alerts = detection?.alerts || [];
  const fanAlerts = alerts.filter(
    (a) => a.pattern_type === 'fan_in' || a.pattern_type === 'fan_out'
  );

  // Identify unique central hub accounts from fan-in / fan-out alerts
  const hubCandidates = new Map();

  for (const alert of fanAlerts) {
    const involved = alert.involved_account_ids || [];
    const hubId = involved[0];
    if (!hubId) continue;
    if (!hubCandidates.has(hubId)) {
      hubCandidates.set(hubId, {
        hubId,
        severities: [],
        explanations: [],
      });
    }
    const entry = hubCandidates.get(hubId);
    entry.severities.push(alert.severity || 'high');
    if (alert.short_explanation) entry.explanations.push(alert.short_explanation);
  }

  return Array.from(hubCandidates.values()).map((entry) => {
    const incomingTxs = transactions.filter((t) => t.destination_account === entry.hubId);
    const outgoingTxs = transactions.filter((t) => t.source_account === entry.hubId);

    const incomingAccounts = Array.from(new Set(incomingTxs.map((t) => t.source_account)));
    const outgoingAccounts = Array.from(new Set(outgoingTxs.map((t) => t.destination_account)));

    const totalIncoming = incomingTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalOutgoing = outgoingTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0);

    const severity = entry.severities.includes('critical')
      ? 'critical'
      : entry.severities.includes('high')
      ? 'high'
      : 'medium';

    return {
      hubId: entry.hubId,
      severity,
      explanations: entry.explanations,
      incomingTxs,
      outgoingTxs,
      incomingAccounts,
      outgoingAccounts,
      totalIncoming,
      totalOutgoing,
      connectedCount: new Set([...incomingAccounts, ...outgoingAccounts]).size,
    };
  });
}

export function buildRapidMovementEvents(transactions = []) {
  const byAccount = new Map();

  for (const tx of transactions) {
    if (!byAccount.has(tx.destination_account)) {
      byAccount.set(tx.destination_account, { incoming: [], outgoing: [] });
    }
    if (!byAccount.has(tx.source_account)) {
      byAccount.set(tx.source_account, { incoming: [], outgoing: [] });
    }
    byAccount.get(tx.destination_account).incoming.push(tx);
    byAccount.get(tx.source_account).outgoing.push(tx);
  }

  const events = [];

  for (const [accountId, io] of byAccount.entries()) {
    if (io.incoming.length === 0 || io.outgoing.length === 0) continue;

    const sortedIn = [...io.incoming].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    const sortedOut = [...io.outgoing].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    // Match each outgoing transfer to the most recent preceding incoming transfer (or total inflow window)
    const totalInflow = sortedIn.reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const lastInBeforeOut = (outTime) =>
      [...sortedIn].reverse().find((i) => new Date(i.timestamp) <= outTime) || sortedIn[0];

    for (const outTx of sortedOut) {
      const outTime = new Date(outTx.timestamp);
      const inTx = lastInBeforeOut(outTime);
      const inTime = new Date(inTx.timestamp);
      const deltaMinutes = Math.round((outTime - inTime) / 60000);
      if (deltaMinutes < 0 || deltaMinutes > 120) continue;

      const inAmount = Number(inTx.amount) || 0;
      const outAmount = Number(outTx.amount) || 0;
      const onwardPct = totalInflow > 0 ? Math.min(100, Math.round((outAmount / inAmount) * 100)) : 0;

      events.push({
        id: `${inTx.transaction_id}->${outTx.transaction_id}`,
        accountId,
        incomingTxId: inTx.transaction_id,
        outgoingTxId: outTx.transaction_id,
        incomingTime: inTx.timestamp,
        outgoingTime: outTx.timestamp,
        timeDeltaMinutes: deltaMinutes,
        incomingAmount: inAmount,
        outgoingAmount: outAmount,
        onwardPct,
        severity: deltaMinutes <= 10 && onwardPct >= 80 ? 'critical' : deltaMinutes <= 20 ? 'high' : 'medium',
      });
    }
  }

  return events.sort((a, b) => a.timeDeltaMinutes - b.timeDeltaMinutes);
}
