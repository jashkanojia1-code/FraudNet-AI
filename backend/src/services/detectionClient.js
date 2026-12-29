const { spawn } = require('child_process');
const path = require('path');

const REPO_ROOT = path.resolve(__dirname, '../../..');
const UI_PATTERN_MAP = {
  cycle: 'circular_transaction',
  rapid_forwarding: 'rapid_movement'
};

// Remove ground-truth label before sending data to graph/ML code
function stripLabels(transactions) {
  return transactions.map(({ label, ...tx }) => tx);
}

function normalizePatternName(name) {
  return UI_PATTERN_MAP[name] || name;
}

function normalizeResponse(data, txCount) {
  const networks = Array.isArray(data.networks) ? data.networks : [];
  const rawAlerts = Array.isArray(data.alerts) ? data.alerts : [];
  const alerts = rawAlerts.map((a) => ({
    ...a,
    pattern_type: normalizePatternName(a.pattern_type)
  }));
  const accountRisks = Array.isArray(data.account_risks) ? data.account_risks : [];

  return {
    summary: {
      ...(data.summary || {}),
      total_transactions: txCount,
      networks_found: data.summary?.networks_found ?? data.summary?.network_count ?? networks.length,
      alerts_count: data.summary?.alerts_count ?? data.summary?.alert_count ?? alerts.length,
      engine_connected: true
    },
    networks,
    alerts,
    account_risks: accountRisks
  };
}

function runLocalPipeline(cleanTransactions) {
  const pythonBin = process.env.PYTHON_BIN || 'python';

  return new Promise((resolve, reject) => {
    const proc = spawn(pythonBin, ['-m', 'intelligence.pipeline'], {
      cwd: REPO_ROOT,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      stdio: ['pipe', 'pipe', 'pipe']
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      proc.kill();
      const err = new Error('Detection pipeline timed out after 60s');
      err.status = 504;
      reject(err);
    }, 60000);

    proc.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    proc.on('error', (spawnErr) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const err = new Error(`Failed to start Python detection pipeline (${pythonBin}): ${spawnErr.message}`);
      err.status = 502;
      reject(err);
    });
    proc.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        const err = new Error(`Detection pipeline failed (exit ${code}): ${stderr.trim() || 'unknown error'}`);
        err.status = 502;
        return reject(err);
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        const err = new Error('Detection pipeline returned invalid JSON');
        err.status = 502;
        reject(err);
      }
    });

    proc.stdin.write(JSON.stringify({ transactions: cleanTransactions, use_ml: true }));
    proc.stdin.end();
  });
}

async function runDetection(transactions) {
  const clean = stripLabels(transactions);

  if (!clean.length) {
    return {
      summary: {
        total_transactions: 0,
        networks_found: 0,
        alerts_count: 0,
        engine_connected: true
      },
      networks: [],
      alerts: [],
      account_risks: []
    };
  }

  const engineURL = process.env.DETECTION_ENGINE_URL;

  // Explicit opt-out for isolated Express-only smoke tests
  if (process.env.DETECTION_MODE === 'disabled') {
    return {
      summary: {
        total_transactions: clean.length,
        networks_found: 0,
        alerts_count: 0,
        engine_connected: false
      },
      networks: [],
      alerts: [],
      account_risks: []
    };
  }

  if (engineURL) {
    const url = `${engineURL.replace(/\/$/, '')}/detect`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactions: clean })
    }).catch(() => {
      const err = new Error(`Detection engine unreachable at ${url}`);
      err.status = 502;
      throw err;
    });

    if (!res.ok) {
      const err = new Error(`Detection engine returned ${res.status}`);
      err.status = 502;
      throw err;
    }

    const data = await res.json();
    return normalizeResponse(data, clean.length);
  }

  const data = await runLocalPipeline(clean);
  return normalizeResponse(data, clean.length);
}

module.exports = { runDetection, stripLabels };
