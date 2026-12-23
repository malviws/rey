import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { SetupPage } from '@/components/setup/SetupPage';
import { publicSettings } from '@/lib/config';
import { isLocalHost } from '@/lib/local';

export const metadata: Metadata = { title: 'Rey setup' };
export const dynamic = 'force-dynamic';

export default async function Page() {
  if (!isLocalHost((await headers()).get('host'))) notFound();
  return <SetupPage initial={publicSettings()} />;
}
