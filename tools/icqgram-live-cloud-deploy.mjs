#!/usr/bin/env node
// Run on the release host. Credential values stay in memory and pipe/HTTPS input.
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { readdirSync } from 'node:fs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);
const host = spawnSync('/usr/sbin/scutil', ['--get', 'ComputerName'], { encoding: 'utf8' }).stdout?.trim() || '';
if (!/^(macstudio|macmini)/.test(host.toLowerCase().replace(/[^a-z0-9]/g, ''))) {
  console.error('Cloud Live releases must run on Mac Studio, or Mac Mini as fallback.');
  process.exit(1);
}

function fromVault(name) {
  const result = spawnSync('bash', [join(homedir(), 'Claude/admira-vault/vault-get.sh'), name], {
    encoding: 'utf8', timeout: 20000, maxBuffer: 128 * 1024,
  });
  return result.status === 0 ? result.stdout.trim() : '';
}
const token = String(process.env.CLOUDFLARE_API_TOKEN || fromVault('CLOUDFLARE_API_TOKEN')).trim();
// Prefer a separately provisioned writer credential when available. It never
// enters the Telegram Worker: only the small private session-vault receives it.
const writer = String(process.env.ICQGRAM_SECRET_WRITER_TOKEN || fromVault('ICQGRAM_SECRET_WRITER_TOKEN') || token).trim();
if (!token || !writer) {
  console.error('Cloudflare release credentials are unavailable on this host.');
  process.exit(1);
}
const redact = value => String(value || '').replaceAll(token, '[redacted]').replaceAll(writer, '[redacted]');
const childEnv = { ...process.env, CLOUDFLARE_API_TOKEN: token, WRANGLER_SEND_METRICS: 'false' };

function run(command, args, { cwd = root, input } = {}) {
  const result = spawnSync(command, args, {
    cwd, env: childEnv, input, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  if (result.stdout) process.stdout.write(redact(result.stdout));
  if (result.stderr) process.stderr.write(redact(result.stderr));
  if (result.error || result.status !== 0) throw new Error('Release step failed: ' + command);
}

async function cf(path, method = 'GET', body) {
  const response = await fetch('https://api.cloudflare.com/client/v4' + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok || data.success !== true) {
    const codes = (data.errors || []).map(x => x.code).filter(Number.isFinite).join(',');
    throw new Error('Cloudflare request failed: HTTP ' + response.status + (codes ? ' / codes ' + codes : ''));
  }
  return data.result;
}

try {
  run(process.execPath, ['--test', 'icqgram-live-proxy.test.mjs', 'win95-icqgram-live.test.mjs', 'zona-superprotegida-consejeros.test.mjs']);
  for (const project of ['icqgram-session-vault', 'icqgram-live']) {
    const cwd = join(root, 'workers', project);
    run('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd });
    const tests = readdirSync(join(cwd, 'test')).filter(name => name.endsWith('.test.mjs')).map(name => 'test/' + name);
    if (!tests.length) throw new Error('Worker tests are missing: ' + project);
    run(process.execPath, ['--test', ...tests], { cwd });
    run('npx', ['--yes', 'wrangler', 'deploy', '--dry-run'], { cwd });
  }
  const accountIds = process.env.CLOUDFLARE_ACCOUNT_ID
    ? [process.env.CLOUDFLARE_ACCOUNT_ID]
    : (await cf('/accounts')).map(x => x.id);
  let account, project;
  for (const id of accountIds) {
    if (!/^[a-f0-9]{32}$/i.test(id)) continue;
    try { project = await cf('/accounts/' + id + '/pages/projects/admira-live'); account = id; break; }
    catch { /* Only select an account containing the intended Pages project. */ }
  }
  if (!account || project?.name !== 'admira-live') throw new Error('Release account/project could not be verified.');
  childEnv.CLOUDFLARE_ACCOUNT_ID = account;
  const vaultDir = join(root, 'workers/icqgram-session-vault');
  run('npx', ['--yes', 'wrangler', 'deploy', '--keep-vars', '--var', 'ICQGRAM_CF_ACCOUNT_ID:' + account], { cwd: vaultDir });
  run('npx', ['--yes', 'wrangler', 'secret', 'put', 'ICQGRAM_SECRET_WRITER_TOKEN'], { cwd: vaultDir, input: writer + '\n' });
  run('npx', ['--yes', 'wrangler', 'deploy', '--keep-vars'], { cwd: join(root, 'workers/icqgram-live') });
  for (const name of ['icqgram-session-vault', 'icqgram-live']) {
    const subdomain = await cf('/accounts/' + account + '/workers/scripts/' + name + '/subdomain');
    if (subdomain.enabled !== false || subdomain.previews_enabled === true) throw new Error('A private Worker has an unexpected public URL.');
  }
  const services = { ...project.deployment_configs.production.services,
    ICQGRAM_LIVE: { service: 'icqgram-live', environment: 'production' } };
  await cf('/accounts/' + account + '/pages/projects/admira-live', 'PATCH', {
    deployment_configs: { production: { services } },
  });
  const current = await cf('/accounts/' + account + '/pages/projects/admira-live');
  if (current.deployment_configs.production.services.ICQGRAM_LIVE?.service !== 'icqgram-live') throw new Error('Pages binding was not confirmed.');
  console.log('Private Workers and production Pages binding are ready.');
  console.log('Publish the merged Pages commit with ./deploy.sh on this host.');
} catch (error) {
  console.error(redact(error.message));
  process.exitCode = 1;
}
