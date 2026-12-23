'use client';

import { createContext, useContext } from 'react';
import type { PortalRef } from '@/lib/hubspotLinks';

/** The few settings that components in the browser need. Contains no keys. */
export interface AppInfo {
  mode: 'live' | 'sample';
  userName: string;
  userEmail: string;
  /** Null with sample data: there is no HubSpot account behind it. */
  portal: PortalRef | null;
  fireflies: boolean;
  slack: boolean;
}

const Context = createContext<AppInfo | null>(null);

export function AppProvider({ info, children }: { info: AppInfo; children: React.ReactNode }) {
  return <Context.Provider value={info}>{children}</Context.Provider>;
}

export function useApp(): AppInfo {
  const info = useContext(Context);
  if (!info) throw new Error('useApp needs AppProvider around it.');
  return info;
}
