import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { withPresentSettings } from './cache';
import { getConfig, getMode, logError, type AppConfig } from './config';
import { friendlyError, type FriendlyError } from './errors';
import { isLocalHost } from './local';

/**
 * First line of every page: local addresses only, and off to the setup page
 * until Rey has what it needs.
 */
export async function requireReady(): Promise<AppConfig> {
  if (!isLocalHost((await headers()).get('host'))) notFound();
  if (getMode() === 'setup') redirect('/setup');
  return getConfig();
}

/** Loads the data of a page. A failure comes back as a plain message for <PageProblem>. */
export async function loadPage<T>(
  scope: string,
  load: () => Promise<T>
): Promise<{ data: T; error?: undefined } | { data?: undefined; error: FriendlyError }> {
  try {
    return { data: await withPresentSettings(load) };
  } catch (e) {
    logError(scope, e);
    return { error: friendlyError(e) };
  }
}
