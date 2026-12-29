//Remove ground truth label before sending it to ML code
function stripLabels(transactions) {
    return transactions.map(({label, ...tx}) => tx);
}

async function runDetection(transactions) {
    const clean = stripLabels(transactions);
    const engineURL = process.env.DETECTION_ENGINE_URL;

    if(!clean.length || !engineURL) {
        return {
            summary: {
                total_transactions: clean.length,
                networks_found: 0,
                alerts_count: 0,
                engine_connected:Boolean(engineURL)
            },
            networks: [],
            alerts: [],
        };
    }
    const url = `${engineURL.replace(/\/$/, '')}/detect`;
    const res = await fetch(url, {
        method:'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactions: clean })
    }).catch(() => {
        const err = new Error(`Detection engine unreachable at ${url}`);
        err.status = 502;
        throw err;
    });

    if(!res.ok) {
        const err = new Error(`Detection engine returned ${res.status}`);
        err.status = 502;
        throw err;
    }

    const data = await res.json();
    const networks = Array.isArray(data.networks) ? data.networks : [];
    const alerts = Array.isArray(data.alerts) ? data.alerts : [];

    return {
        summary: {
            total_transactions: clean.length,
            networks_found: data.summary?.networks_found ?? networks.length,
            engine_connected: true,
            alerts_count: data.summary?.alerts_count ?? alerts.length,
        },
        networks,
        alerts
    };
}

module.exports = { runDetection, stripLabels };