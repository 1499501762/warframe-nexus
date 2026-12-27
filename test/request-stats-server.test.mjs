import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function waitForServer(child, timeoutMs = 10_000) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timer = setTimeout(() => {
      reject(new Error(`Server did not start within ${timeoutMs}ms: ${output}`));
    }, timeoutMs);
    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes('warframe-nexus running at')) {
        clearTimeout(timer);
        child.stdout.off('data', onData);
        resolve();
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', (chunk) => { output += chunk.toString(); });
    child.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited with ${code}: ${output}`));
    });
  });
}

test('server records API traffic and exposes aggregated statistics only with a bearer token', async () => {
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'wf-nexus-server-stats-'));
  const file = path.join(dir, 'request-stats.json');
  const port = await freePort();
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: '127.0.0.1',
      WF_NEXUS_STATS_TOKEN: 'integration-secret',
      WF_NEXUS_STATS_FILE: file,
      WF_NEXUS_STATS_FLUSH_MS: '50',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    await waitForServer(child);
    assert.equal((await fetch(`${base}/api/probe-one?v=1.3.5`, {
      headers: {
        'CF-Connecting-IP': '203.0.113.10',
        'X-Forwarded-For': '198.51.100.99, 104.22.0.1',
      },
    })).status, 404);
    assert.equal((await fetch(`${base}/api/probe-two`, {
      headers: { 'X-Forwarded-For': '198.51.100.7' },
    })).status, 404);
    assert.equal((await fetch(`${base}/api/probe-three`, {
      headers: {
        'X-Forwarded-For': '2001:db8::7',
        'X-WF-Nexus-Version': '1.3.4',
      },
    })).status, 404);
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await fetch(`${base}/robots.txt?v=e7cd4872c5ccd717`)).status, 404);

    assert.equal((await fetch(`${base}/api/stats`)).status, 401);
    assert.equal((await fetch(`${base}/api/stats`, {
      headers: { Authorization: 'Bearer wrong-secret' },
    })).status, 401);
    const statsResponse = await fetch(`${base}/api/stats`, {
      headers: { Authorization: 'Bearer integration-secret' },
    });
    assert.equal(statsResponse.status, 200);
    const stats = await statsResponse.json();
    assert.equal(stats.requests, 5);
    assert.equal(stats.apiRequests, 3);
    assert.equal(stats.uniqueIps, 4);
    assert.equal(stats.uniqueVersions, 3);
    assert.deepEqual(
      Object.fromEntries(stats.byVersion.map((item) => [item.version, item.requests])),
      { '1.3.5': 1, '1.3.4': 1, unknown: 3 },
    );
    assert.equal(stats.byApi.find((item) => item.api === '/api/*').requests, 3);
    assert.equal(stats.byApi.some((item) => item.api === 'system:health'), false);
    assert.equal(stats.byResource.find((item) => item.resource === 'system:health').requests, 1);
    assert.equal(stats.byResource.find((item) => item.resource === 'web:other').requests, 1);
    assert.equal(stats.byIp.find((item) => item.ip === '203.0.113.10').requests, 1);
    assert.equal(stats.byIp.find((item) => item.ip === '198.51.100.7').requests, 1);
    assert.equal(stats.byIp.find((item) => item.ip === '2001:db8::7').requests, 1);
    assert.equal(stats.combinations.find((item) => item.version === '1.3.5').api, '/api/*');

    const filtered = await (await fetch(`${base}/api/stats?version=1.3.5`, {
      headers: { Authorization: 'Bearer integration-secret' },
    })).json();
    assert.equal(filtered.requests, 1);
    assert.equal(filtered.byIp[0].ip, '203.0.113.10');
    assert.equal((await fetch(`${base}/api/stats?date=not-a-date`, {
      headers: { Authorization: 'Bearer integration-secret' },
    })).status, 400);

    await new Promise((resolve) => setTimeout(resolve, 250));
    const persisted = JSON.parse(await fs.promises.readFile(file, 'utf8'));
    assert.equal(persisted.schema, 1);
    assert.equal(persisted.entries.reduce((sum, entry) => sum + entry.count, 0), 5);
    assert.equal(persisted.entries.find((entry) => entry.version === '1.3.4').ip, '2001:db8::7');
  } finally {
    if (child.exitCode === null) child.kill();
    await new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      const timer = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 2_000);
      child.once('exit', () => { clearTimeout(timer); resolve(); });
    });
    await fs.promises.rm(dir, { recursive: true, force: true });
  }
});
