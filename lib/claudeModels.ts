/** The Claude models offered in Settings. No server-only imports. */

export interface ClaudeModel {
  id: string;
  label: string;
  note: string;
  /**
   * Whether the API can re-run a declined request on another model
   * (`fallbacks`). The parameter is not available for Haiku.
   */
  fallbacks: boolean;
  /**
   * Web search without dynamic filtering. The filtering runs code on Anthropic's
   * side, and zero data retention doesn't cover that.
   */
  directSearch?: boolean;
}

export const CLAUDE_MODELS: ClaudeModel[] = [
  {
    id: 'claude-opus-5-6',
    label: 'Claude Opus 5.6',
    note: 'Recommended. Best at reading a long history and at writing emails.',
    fallbacks: true,
  },
  {
    id: 'claude-sonnet-5-6',
    label: 'Claude Sonnet 5.6',
    note: 'Costs about half as much as Opus.',
    fallbacks: true,
  },
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    note: 'Cheapest and fastest. Good for summaries, weaker at drafting.',
    fallbacks: false,
  },
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    note: 'For Claude accounts with zero data retention, where Opus 5.6 is not offered.',
    fallbacks: true,
    directSearch: true,
  },
];

export function findModel(id: string): ClaudeModel | undefined {
  return CLAUDE_MODELS.find(m => m.id === id);
}
