// Carlos t1312u: el modo kiosko (y trabajo/hackeo) despierta los monitores apagados antes de colocar nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const ps = readFileSync(new URL('./fleet/windows/admiranext-modo.ps1', import.meta.url), 'utf8');

test('despertar monitores: SC_MONITORPOWER encender + reinicio del temporizador + movimiento de 0 px, antes de enumerar monitores', () => {
  assert.match(ps, /SendMessageTimeout\(\(IntPtr\)0xFFFF, 0x0112, \(IntPtr\)0xF170, \(IntPtr\)\(-1\)/);
  assert.match(ps, /SetThreadExecutionState\(0x00000003\)/);
  assert.match(ps, /mouse_event\(0x0001, 0, 0, 0, UIntPtr\.Zero\)/);
  assert.ok(ps.indexOf('DespertarMonitores\n') < ps.indexOf('$mons = RecargarMonitores'), 'se despierta antes de leer los monitores');
});

test('despertar monitores: sin ventanas, sin tocar player/kiosco ni secretos, y no actua en estado ni DryRun', () => {
  assert.match(ps, /CreateNoWindow = \$true/);
  assert.ok(ps.includes("if ($DryRun -or $Modo -eq 'estado' -or $Modo -eq 'monitor' -or $Modo -eq 'monitores') { return }"));
  assert.match(ps, /monitor-timeout-ac 0/);
  assert.match(ps, /-WindowStyle Hidden/);
  const bloque = ps.slice(ps.indexOf('# ---- DESPERTAR MONITORES'), ps.indexOf('# ---- Monitores (ordenados'));
  assert.ok(bloque.length > 500);
  assert.doesNotMatch(bloque, /8765|4749|admira\.exe|player\.html|estado\.json|ADmira\.lnk|SetCursorPos|cursor:none/);
  assert.doesNotMatch(bloque, /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/);
});

test('relanzado en la sesion de consola: sin admin se pregunta el usuario a WTS y se avisa claro si no se puede registrar la tarea (AdmiraNeXT05)', () => {
  assert.match(ps, /WTSQuerySessionInformation\(\[IntPtr\]::Zero, \[int\]\$consola, 5/);
  assert.match(ps, /no se pudo saber quien esta en la pantalla/);
  assert.match(ps, /Register-ScheduledTask[^\n]*-ErrorAction Stop/);
  assert.match(ps, /no hay permisos de administrador para lanzar en la sesion de/);
});

test('modo win95: abre Win95 con la llave y sale sin colocar ni minimizar nada', () => {
  assert.match(ps, /\[ValidateSet\('kiosko','trabajo','desarrollo','hackeo','win95','estado','monitores','monitor'\)\]/);
  const i = ps.indexOf("if ($Modo -eq 'win95')");
  const bloque = ps.slice(i, ps.indexOf("# ---- KIOSKO ----"));
  assert.match(bloque, /AbrirWin95/);
  assert.doesNotMatch(bloque, /Minimizar|Put\(|ShowWindow|GuardarUltimo/);
});
