import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { badRequest, readJson, setupRoute } from '@/lib/api';
import { checkClaudeKey } from '@/lib/claude';
import { findModel } from '@/lib/claudeModels';
import { DEFAULT_CLAUDE_MODEL, publicSettings, saveClaude } from '@/lib/config';
import type { ClaudeKeyAnswer, SetupAnswer } from '@/lib/setupTypes';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * `{apiKey}` checks a key with a free request and saves it. `{model}` changes
 * the model that Rey uses.
 */
export const POST = setupRoute('setup claude', async req => {
  const { apiKey, model } = await readJson(req);

  if (typeof apiKey === 'string' && apiKey.trim()) {
    const key = apiKey.trim();
    let available: string[];
    try {
      available = (await checkClaudeKey(key)).map(m => m.id);
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) {
        return badRequest('Claude does not accept this key. Check that you copied all of it, and that it has not been deleted.');
      }
      if (e instanceof Anthropic.APIConnectionError) {
        return badRequest('Claude could not be reached. Check your internet connection and try again.');
      }
      throw e;
    }
    const wanted = publicSettings().claude?.model ?? DEFAULT_CLAUDE_MODEL;
    // If the key can't use any of the models on offer, the default stays and the
    // first request says what is wrong.
    saveClaude({ apiKey: key, model: available.includes(wanted) ? wanted : (available[0] ?? wanted) });
    const answer: ClaudeKeyAnswer = { settings: publicSettings(), available };
    return NextResponse.json(answer);
  }

  if (typeof model === 'string') {
    if (!findModel(model)) return badRequest('Choose one of the models in the list.');
    if (!publicSettings().claude) return badRequest('Enter your Claude API key first.');
    saveClaude({ model });
    const answer: SetupAnswer = { settings: publicSettings() };
    return NextResponse.json(answer);
  }
  return badRequest('Paste your Claude API key first.');
});
