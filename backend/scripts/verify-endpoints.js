const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const PORT = '5055';
const BASE = `http://127.0.0.1:${PORT}`;
const samples = path.join(__dirname, '../../sample-data');

async function upload(file, content) {
  const form = new FormData();
  form.append('file', new Blob([content], { type: 'text/csv' }), file);
  const res = await fetch(`${BASE}/api/v1/transactions/upload`, { method: 'POST', body: form });
  return { status: res.status, body: await res.json() };
}

async function waitUp(server) {
  for (let i = 0; i < 40; i++) {
    if (server.exitCode !== null) {
      throw new Error(`Server exited early with code ${server.exitCode}`);
    }
    try {
      const r = await fetch(`${BASE}/api/v1/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server failed to start');
}

async function main() {
  const server = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT, DETECTION_ENGINE_URL: '', DETECTION_MODE: '' },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let serverErr = '';
  server.stderr.on('data', (d) => { serverErr += d; });

  try {
    await waitUp(server);

    const health = await (await fetch(`${BASE}/api/v1/health`)).json();
    assert.strictEqual(health.status, 'ok');

    const ok = await upload('sample_transactions.csv', fs.readFileSync(path.join(samples, 'sample_transactions.csv')));
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.body.accepted_count, 25);
    assert.strictEqual(ok.body.rejected_count, 0);

    const list = await (await fetch(`${BASE}/api/v1/transactions`)).json();
    assert.strictEqual(list.count, 25);
    assert.ok(Date.parse(list.transactions[0].timestamp) <= Date.parse(list.transactions[24].timestamp));

    const detectRes = await fetch(`${BASE}/api/v1/detection/run`, { method: 'POST' });
    const detect = await detectRes.json();
    assert.strictEqual(detectRes.status, 200, JSON.stringify(detect));
    assert.strictEqual(detect.summary.total_transactions, 25);
    assert.strictEqual(detect.summary.engine_connected, true);
    assert.ok(detect.alerts.length > 0, 'Expected real M2 pattern alerts');
    assert.ok(detect.networks.length > 0, 'Expected connected network clusters');
    assert.ok(Array.isArray(detect.account_risks) && detect.account_risks.length > 0, 'Expected M3 account_risks');

    const patternSet = new Set(detect.alerts.map((a) => a.pattern_type));
    assert.ok(patternSet.has('fan_in'), `Missing fan_in in ${[...patternSet]}`);
    assert.ok(patternSet.has('fan_out'), `Missing fan_out in ${[...patternSet]}`);
    assert.ok(patternSet.has('circular_transaction'), `Missing circular_transaction in ${[...patternSet]}`);
    assert.ok(patternSet.has('layering'), `Missing layering in ${[...patternSet]}`);
    assert.ok(patternSet.has('rapid_movement'), `Missing rapid_movement in ${[...patternSet]}`);

    const summary = await (await fetch(`${BASE}/api/v1/analytics/summary`)).json();
    assert.strictEqual(summary.total_transactions, 25);
    assert.deepStrictEqual(summary.currencies, ['INR']);
    assert.ok(summary.volume_by_currency.INR > 0);
    assert.strictEqual(summary.alerts_count, detect.alerts.length);

    const bad = await upload('bad_transactions.csv', fs.readFileSync(path.join(samples, 'bad_transactions.csv')));
    assert.strictEqual(bad.body.accepted_count, 1);
    assert.strictEqual(bad.body.rejected_count, 7);

    const empty = await upload('empty_transactions.csv', fs.readFileSync(path.join(samples, 'empty_transactions.csv')));
    assert.strictEqual(empty.body.accepted_count, 0);
    assert.strictEqual(empty.body.rejected_count, 0);

    const emptyDetect = await (await fetch(`${BASE}/api/v1/detection/run`, { method: 'POST' })).json();
    assert.strictEqual(emptyDetect.summary.total_transactions, 0);
    assert.deepStrictEqual(emptyDetect.alerts, []);

    const missing = await upload('missing.csv', 'transaction_id,amount\n1,100\n');
    assert.strictEqual(missing.status, 400);
    assert.ok(missing.body.missing_columns.includes('timestamp'));

    console.log('All integrated API + ML/graph tests passed.');
    console.log('Patterns detected:', [...patternSet].sort().join(', '));
    console.log('Networks found:', detect.networks.length, '| Alerts:', detect.alerts.length, '| Accounts scored:', detect.account_risks.length);
  } finally {
    server.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
