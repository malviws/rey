'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { postJson } from '@/lib/clientFetch';
import type { PublicSettings } from '@/lib/config';
import { missingProfileFields, PROFILE_FIELDS, type SellerProfile } from '@/lib/profile';
import type { SetupAnswer } from '@/lib/setupTypes';
import { Button, ErrorNote } from '../ui';
import { useTask } from '../useTask';
import { Field, FIELD_CLASS, SetupSection } from './SetupSection';

/** About the user and their company. Every text Rey writes is based on this. */
export function ProfileSection({
  settings,
  onSaved,
}: {
  settings: PublicSettings;
  onSaved: (settings: PublicSettings) => void;
}) {
  const [profile, setProfile] = useState<SellerProfile>(settings.profile);
  const save = useTask<SetupAnswer>();
  const missing = missingProfileFields(profile);
  const complete = missingProfileFields(settings.profile).length === 0;
  const changed = PROFILE_FIELDS.some(f => profile[f.key] !== settings.profile[f.key]);

  async function submit() {
    const answer = await save.run(signal => postJson('/api/setup/profile', profile, signal));
    if (answer) {
      setProfile(answer.settings.profile);
      onSaved(answer.settings);
    }
  }

  return (
    <SetupSection id="profile" title="3. About you and your company" status={complete ? 'done' : 'needed'}>
      <p>
        Rey writes with this in mind: who you sell to, what counts as a good lead, which results you may mention, and how your
        emails sound. The more specific, the better the drafts.
      </p>
      <form
        className="space-y-4"
        onSubmit={e => {
          e.preventDefault();
          void submit();
        }}
      >
        {PROFILE_FIELDS.map(f => {
          const props = {
            value: profile[f.key],
            maxLength: f.maxLength,
            placeholder: f.placeholder,
            className: FIELD_CLASS,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setProfile(p => ({ ...p, [f.key]: e.target.value })),
          };
          return (
            <Field key={f.key} label={f.label} hint={f.hint} required={f.required}>
              {f.rows > 1 ? <textarea rows={f.rows} {...props} className={`${FIELD_CLASS} resize-y leading-relaxed`} /> : <input {...props} />}
            </Field>
          );
        })}
        {save.error && <ErrorNote error={save.error} />}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" size="md" busy={save.busy} disabled={missing.length > 0 || (complete && !changed)}>
            Save
          </Button>
          {missing.length > 0 ? (
            <span className="text-xs text-muted">Still needed: {missing.map(f => f.label.toLowerCase()).join(', ')}</span>
          ) : (
            save.data &&
            !changed && (
              <span role="status" className="flex items-center gap-1.5 text-xs font-medium text-good">
                <Check className="h-3.5 w-3.5" aria-hidden /> Saved
              </span>
            )
          )}
        </div>
      </form>
    </SetupSection>
  );
}
