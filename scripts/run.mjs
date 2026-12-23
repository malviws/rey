/**
 * Runs Next.js for `npm run dev`, `npm run build` and `npm start`.
 *
 * It switches off the usage statistics that Next.js would otherwise send, so
 * Rey only talks to the services you connect. And before the very first start
 * it builds Rey, so that `npm start` is all you need. "Start Rey" on Windows also
 * asks for the browser to be opened (REY_OPEN=1).
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const next = require.resolve('next/dist/bin/next');
const args = process.argv.slice(2);

process.env.NEXT_TELEMETRY_DISABLED = '1';

if (args[0] === 'start' && !existsSync('.next/BUILD_ID')) {
  console.log('First start: preparing Rey. This can take a minute.');
  // The build writes for developers, so its text only appears if something goes wrong.
  const { status, stdout } = spawnSync(process.execPath, [next, 'build'], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
  if (status !== 0) {
    console.log(stdout);
    process.exit(status ?? 1);
  }
}

if (args[0] === 'start' && process.env.REY_OPEN === '1') {
  const url = 'http://127.0.0.1:3030';
  const timer = setInterval(async () => {
    if (!(await fetch(url, { redirect: 'manual' }).catch(() => null))) return;
    clearInterval(timer);
    spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', windowsHide: true });
  }, 500);
}

process.argv = [process.execPath, next, ...args];
require(next);
