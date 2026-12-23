/**
 * Runs Next.js for `npm run dev`, `npm run build` and `npm start`.
 *
 * It switches off the usage statistics that Next.js would otherwise send, so
 * Rey only talks to the services you connect. And before the very first start
 * it builds Rey, so that `npm start` is all you need.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const next = require.resolve('next/dist/bin/next');
const args = process.argv.slice(2);

process.env.NEXT_TELEMETRY_DISABLED = '1';

if (args[0] === 'start' && !existsSync('.next/BUILD_ID')) {
  console.log('First start: preparing Rey. This can take a minute.');
  const { status } = spawnSync(process.execPath, [next, 'build'], { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
}

process.argv = [process.execPath, next, ...args];
require(next);
