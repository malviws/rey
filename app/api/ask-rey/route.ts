import { apiRoute, badRequest, readJson } from '@/lib/api';
import { askReyStream, type ChatMessage } from '@/lib/askRey';
import { isObject } from '@/lib/json';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const MAX_MESSAGES = 30;

function isChatMessage(m: unknown): m is ChatMessage {
  return isObject(m) && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string';
}

export const POST = apiRoute('ask-rey', async (req, { config }) => {
  const body = await readJson(req);
  const messages = Array.isArray(body.messages)
    ? body.messages
        .filter(isChatMessage)
        .map(({ role, content }) => ({ role, content }))
        .slice(-MAX_MESSAGES)
    : [];
  if (messages.length === 0) return badRequest('Type a question first.');

  const events = askReyStream(config.hubspot.ownerId, messages);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await events.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(`data: ${JSON.stringify(value)}\n\n`));
    },
    // The browser closed the chat, so stop asking Claude as well.
    async cancel() {
      await events.return(undefined);
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform' },
  });
});
