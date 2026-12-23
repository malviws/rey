/** HubSpot's own call results. It stores them as IDs. No server-only imports. */

export const CALL_RESULTS = {
  connected: 'f240bbac-87c9-4f6e-bf70-924b57d47db7',
  voicemail: 'b2cf5968-551e-4856-9783-52b3da59a7d0',
  liveMessage: 'a4c4c377-d246-4b32-a13b-75a56a4cd0ff',
  noAnswer: '73a0d17f-1163-4015-bdd5-ec830791da20',
  busy: '9d9162e7-6cf3-4944-bf63-4dff82258764',
  wrongNumber: '17b47fee-58de-441e-a44c-c6300d46f273',
} as const;

const LABELS: Record<string, string> = {
  [CALL_RESULTS.connected]: 'Connected',
  [CALL_RESULTS.voicemail]: 'Left voicemail',
  [CALL_RESULTS.liveMessage]: 'Left a message',
  [CALL_RESULTS.noAnswer]: 'No answer',
  [CALL_RESULTS.busy]: 'Busy',
  [CALL_RESULTS.wrongNumber]: 'Wrong number',
};

/** The result in words. Empty for an ID Rey doesn't know, such as one an account added itself. */
export function callResultLabel(result: string | null | undefined): string {
  if (!result) return '';
  return LABELS[result] ?? (/^[0-9a-f-]{20,}$/i.test(result) ? '' : result);
}
