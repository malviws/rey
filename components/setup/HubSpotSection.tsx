'use client';

import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type { PublicSettings } from '@/lib/config';
import { HUBSPOT_SCOPES } from '@/lib/hubspotScopes';
import type { HubSpotCheckAnswer, SetupAnswer } from '@/lib/setupTypes';
import { Button, CopyButton, ErrorNote } from '../ui';
import { useTask } from '../useTask';
import { Field, FIELD_CLASS, HowTo, SetupSection } from './SetupSection';

/** The HubSpot key, checked live, and the choice of who the user is. */
export function HubSpotSection({
  settings,
  onSaved,
}: {
  settings: PublicSettings;
  onSaved: (settings: PublicSettings) => void;
}) {
  const saved = settings.hubspot;
  const [token, setToken] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [open, setOpen] = useState(!saved);
  const check = useTask<HubSpotCheckAnswer>();
  const save = useTask<SetupAnswer>();

  async function checkKey(withToken: boolean) {
    const answer = await check.run(signal => postJson('/api/setup/hubspot', withToken ? { token } : {}, signal));
    if (answer) {
      setOwnerId(answer.currentOwnerId ?? '');
      save.setData(null);
    }
  }

  async function saveOwner() {
    const answer = await save.run(signal => postJson('/api/setup/hubspot/owner', { ownerId }, signal));
    if (answer) {
      setToken('');
      check.setData(null);
      setOpen(false);
      onSaved(answer.settings);
    }
  }

  const missing = check.data?.checks.filter(c => !c.ok) ?? [];
  return (
    <SetupSection id="hubspot" title="1. HubSpot" status={saved ? 'done' : 'needed'}>
      {saved && !check.data && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Connected to <span className="font-medium">{saved.account.name || `account ${saved.account.portalId}`}</span> as{' '}
            <span className="font-medium">{[saved.owner.firstName, saved.owner.lastName].filter(Boolean).join(' ') || saved.owner.email}</span>
            <span className="text-muted"> (key ending in {saved.keyHint})</span>
          </p>
          <div className="flex gap-2">
            <Button busy={check.busy} onClick={() => checkKey(false)}>
              Check it, or change who I am
            </Button>
            <Button onClick={() => setOpen(o => !o)} aria-expanded={open}>
              Use another key
            </Button>
          </div>
        </div>
      )}

      {open && !check.data && (
        <>
          <p>
            Rey reads your leads, contacts, companies, deals and emails in HubSpot. It only writes when you press a button for it: a
            note, a task or a new lead stage.
          </p>
          <HowTo summary="how to create a HubSpot key">
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>
                In HubSpot, open <b>Development</b>, then <b>Keys</b> and <b>Service keys</b>. You need to be a super admin, or have the
                permission for developer tools. If you don&apos;t see it, ask the person who manages HubSpot in your company.
              </li>
              <li>
                Choose <b>Create service key</b> and call it Rey.
              </li>
              <li>
                Choose <b>Add new scope</b> and tick the permissions in the list below, then <b>Update</b>.
              </li>
              <li>
                Choose <b>Create</b>, show the key and copy it. It starts with pat-.
              </li>
            </ol>
            <p>A private app token with the same permissions works as well.</p>
            <ul className="space-y-1">
              {HUBSPOT_SCOPES.map(s => (
                <li key={s.scope} className="flex flex-wrap items-baseline gap-x-2">
                  <code className="rounded bg-white px-1.5 py-0.5 text-xs">{s.scope}</code>
                  <span className="text-xs text-muted">{s.why}</span>
                </li>
              ))}
            </ul>
            <CopyButton text={HUBSPOT_SCOPES.map(s => s.scope).join('\n')} label="Copy the list" />
            <p className="text-muted">
              Leads are part of Sales Hub Professional and Enterprise. Without them, Rey has no leads to work with.
            </p>
          </HowTo>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              void checkKey(true);
            }}
          >
            <div className="min-w-64 flex-1">
              <Field label="HubSpot key">
                <input
                  type="password"
                  value={token}
                  onChange={e => setToken(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="pat-..."
                  className={FIELD_CLASS}
                />
              </Field>
            </div>
            <Button type="submit" variant="primary" size="md" busy={check.busy} disabled={!token.trim()}>
              Check the key
            </Button>
          </form>
        </>
      )}
      {check.error && <ErrorNote error={check.error} />}

      {check.data && (
        <>
          <p>
            The key belongs to <span className="font-medium">{check.data.account.name || `account ${check.data.account.portalId}`}</span>.
          </p>
          <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {check.data.checks.map(c => (
              <li key={c.label} className="flex items-start gap-2">
                {c.ok ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-label="can be read" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-urgent" aria-label="cannot be read" />
                )}
                <span>
                  {c.label}
                  {!c.ok && (
                    <span className="block text-xs text-muted">
                      {c.problem ?? `Missing: ${c.missingScopes.join(' or ')}`}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {missing.length > 0 && (
            <p className="rounded-lg border border-attention/30 bg-attention-tint px-3.5 py-3">
              Some permissions are missing. Add them to the key in HubSpot; the key stays the same. You can go on now and add them
              later, but the pages that need them won&apos;t work until then.
              {missing.some(c => c.label === 'Leads') &&
                ' Leads also need Sales Hub Professional or Enterprise in your HubSpot account.'}
            </p>
          )}
          <p className="text-xs text-muted">
            Saving notes, tasks and lead stages can only be checked when you do it for the first time.
          </p>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={e => {
              e.preventDefault();
              void saveOwner();
            }}
          >
            <div className="min-w-64 flex-1">
              <Field label="Who are you?" hint="Rey shows the leads, deals and meetings of this HubSpot user.">
                <select value={ownerId} onChange={e => setOwnerId(e.target.value)} className={FIELD_CLASS}>
                  <option value="">Choose yourself</option>
                  {check.data.owners.map(o => (
                    <option key={o.id} value={o.id}>
                      {[o.firstName, o.lastName].filter(Boolean).join(' ') || o.email} {o.email && `(${o.email})`}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Button type="submit" variant="primary" size="md" busy={save.busy} disabled={!ownerId}>
              Save
            </Button>
            <Button size="md" onClick={() => check.setData(null)}>
              Cancel
            </Button>
          </form>
          {save.error && <ErrorNote error={save.error} />}
        </>
      )}
    </SetupSection>
  );
}
