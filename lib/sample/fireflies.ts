import type { FirefliesTranscript, TranscriptDetail } from '../fireflies';
import { sampleWorld } from './data';

/** The recordings of the sample account, newest first, as Fireflies would list them. */
export function sampleTranscripts(): FirefliesTranscript[] {
  return [...sampleWorld().recordings].sort((a, b) => b.dateString.localeCompare(a.dateString));
}

export function sampleTranscript(id: string): TranscriptDetail {
  const t = sampleWorld().recordings.find(r => r.id === id);
  if (!t) throw new Error('Fireflies has no such recording.');
  return { ...t, sentences: [] };
}
