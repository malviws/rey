import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { getMode, setSampleMode } from '@/lib/config';

export const dynamic = 'force-dynamic';

/** Switches the sample data on or off. It is off again when Rey restarts. */
export const POST = setupRoute('setup sample', async req => {
  const { on } = await readJson(req);
  if (typeof on !== 'boolean') return badRequest('on has to be true or false.');
  setSampleMode(on);
  return NextResponse.json({ mode: getMode() });
});
