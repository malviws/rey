'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { patchJson, toUiError, type UiError } from '@/lib/clientFetch';
import { useApp } from './AppContext';
import { Button, ErrorNote, Eyebrow } from './ui';

export interface StageOption {
  id: string;
  label: string;
}

/** Moves the lead to another stage in HubSpot. */
export function LeadStageActions({
  leadId,
  currentStageId,
  stages,
}: {
  leadId: string;
  currentStageId: string;
  /** Stages of the lead's pipeline, in their order there. */
  stages: StageOption[];
}) {
  const router = useRouter();
  const { mode } = useApp();
  const [stageId, setStageId] = useState(currentStageId);
  const [busy, setBusy] = useState(false);
  const [savedAs, setSavedAs] = useState<string | null>(null);
  const [error, setError] = useState<UiError | null>(null);

  // The stage can also change in HubSpot, or through the button below.
  useEffect(() => setStageId(currentStageId), [currentStageId]);

  async function move() {
    setBusy(true);
    setError(null);
    try {
      await patchJson(`/api/leads/${leadId}`, { stageId });
      setSavedAs(stageId);
      router.refresh();
    } catch (e) {
      setError(toUiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3 rounded-xl border border-line bg-white p-4">
      <Eyebrow className="text-accent">Stage</Eyebrow>
      <select
        value={stageId}
        onChange={e => {
          setStageId(e.target.value);
          setSavedAs(null);
        }}
        aria-label="Stage in HubSpot"
        disabled={busy}
        className="block w-full rounded-lg border border-line bg-white px-3 py-2 text-sm"
      >
        {stages.map(s => (
          <option key={s.id} value={s.id}>
            {s.id === currentStageId ? `${s.label} (now)` : s.label}
          </option>
        ))}
      </select>
      {savedAs === stageId ? (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Check className="h-4 w-4 text-good" aria-hidden /> {mode === 'sample' ? 'Moved in the sample data' : 'Moved in HubSpot'}
        </p>
      ) : (
        <Button Icon={ArrowRight} busy={busy} disabled={stageId === currentStageId} onClick={move} className="w-full">
          Move to this stage
        </Button>
      )}
      {error && <ErrorNote error={error} />}
    </section>
  );
}
