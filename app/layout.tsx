import './globals.css';
import type { Metadata } from 'next';
import { AppShell } from '@/components/AppShell';
import { getConfig, getMode, portalRef } from '@/lib/config';

export const metadata: Metadata = {
  title: 'Rey',
  description: 'Follow-up assistant for HubSpot',
  // No icon, and no request for one that doesn't exist.
  icons: { icon: 'data:,' },
};

// What is shown depends on the settings, which can change at any time.
export const dynamic = 'force-dynamic';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-ground text-ink antialiased">{withShell(children)}</body>
    </html>
  );
}

/** Before the setup there is nothing to navigate to, so the setup page stands alone. */
function withShell(children: React.ReactNode) {
  if (getMode() === 'setup') return children;
  const { mode, profile, hubspot, fireflies, slack } = getConfig();
  return (
    <AppShell
      info={{
        mode,
        userName: profile.name,
        userEmail: hubspot.owner.email,
        portal: portalRef(),
        fireflies: fireflies !== null,
        slack: slack !== null,
      }}
    >
      {children}
    </AppShell>
  );
}
