#!/usr/bin/env node
/**
 * Kiosko dedicado de la demo Zapatillas (IEU Puerta Cam + Xtore).
 *
 *   node ops/demo-zapatillas-kiosko.mjs --dry-run
 *   node ops/demo-zapatillas-kiosko.mjs --titulo "Puerta Cam"
 *
 * Abre un Chrome con perfil local AdmiraNeXT-demo-zapatillas y
 * --auto-select-tab-capture-source-by-title, para que «Preparar demo»
 * ya no enseñe el selector de pestaña. No usa el Chrome de cada día,
 * no toca el monitor 1 del 02 ni del 04, no oculta el cursor, no
 * desactiva actualizaciones y no lee ficheros de secretos
 * (OJOS_REMOTOS_TOKEN no se crea ni se consulta aquí).
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromeKioskArgs, DEFAULT_TAB_TITLE, elegirMonitor, IEU_URL, KIOSK_PROFILE_NAME, XTORE_URL } from '../win95-demo-zapatillas-lib.mjs';

function arg(flag, fallback) {
  const i = process.argv.indexOf(flag);
  if (i >= 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) return process.argv[i + 1];
  return fallback;
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ].filter(Boolean);
  return candidates.find((p) => existsSync(p)) || null;
}

async function listarPantallasWindows() {
  const ps = `Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::AllScreens | ForEach-Object { $_.DeviceName + "\`t" + $_.Primary + "\`t" + $_.Bounds.X + "\`t" + $_.Bounds.Y + "\`t" + $_.Bounds.Width + "\`t" + $_.Bounds.Height }`;
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoProfile', '-Command', ps], { windowsHide: true });
    let out = '', err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(err || 'powershell exit ' + code));
      const screens = out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
        const [deviceName, primary, x, y, width, height] = l.split('\t');
        return { deviceName, primary: String(primary).toLowerCase() === 'true', x: Number(x), y: Number(y), width: Number(width), height: Number(height) };
      });
      resolve(screens);
    });
  });
}

const dryRun = process.argv.includes('--dry-run');
const titulo = arg('--titulo', DEFAULT_TAB_TITLE);
const profileDir = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), KIOSK_PROFILE_NAME);

let screens = [];
if (process.platform === 'win32') {
  try { screens = await listarPantallasWindows(); } catch (e) {
    if (!dryRun) {
      console.error('No pude leer los monitores:', e.message || e);
      process.exit(1);
    }
  }
}
const mon = elegirMonitor(screens, os.hostname());
if (!mon.ok && process.platform === 'win32' && !dryRun) {
  console.error(mon.error);
  process.exit(2);
}
const bounds = mon.ok ? { x: mon.screen.x, y: mon.screen.y, width: mon.screen.width, height: mon.screen.height } : null;
const args = chromeKioskArgs({ profileDir, tabTitle: titulo, bounds, urls: [IEU_URL, XTORE_URL] });

if (dryRun) {
  console.log(JSON.stringify({ profileDir, titulo, machine: os.hostname(), bounds, args }, null, 2));
  process.exit(0);
}

if (process.platform !== 'win32') {
  console.error('El kiosko se lanza en un AdmiraNeXT (Windows). Usa --dry-run para ver los argumentos.');
  process.exit(2);
}
const chrome = chromePath();
if (!chrome) {
  console.error('No encuentro Chrome. Instala Google Chrome o define CHROME_PATH.');
  process.exit(2);
}

const child = spawn(chrome, args, { detached: true, stdio: 'ignore' });
child.unref();
console.log('Kiosko arrancado en el perfil dedicado. En Xtore, un clic en Preparar demo (sin selector). El primer login de IEU y de admira.tv en ese perfil es tuyo.');
