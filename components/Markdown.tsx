/**
 * Shows the little formatting Rey uses in its answers: paragraphs, lists, bold,
 * italic and code. Everything else stays plain text. It builds React elements
 * and never inserts HTML, so an answer can't bring any into the page.
 */

type Block = { kind: 'p' | 'ul' | 'ol'; lines: string[] };

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let ended = true;
  for (const line of text.split('\n')) {
    if (!line.trim()) {
      ended = true;
      continue;
    }
    const bullet = /^\s*[-*]\s+(.+)/.exec(line);
    const numbered = /^\s*\d+\.\s+(.+)/.exec(line);
    const kind = bullet ? 'ul' : numbered ? 'ol' : 'p';
    const last = blocks.at(-1);
    const content = (bullet ?? numbered)?.[1] ?? line;
    if (!ended && last?.kind === kind) last.lines.push(content);
    else blocks.push({ kind, lines: [content] });
    ended = false;
  }
  return blocks;
}

const INLINE = /\*\*(.+?)\*\*|\*(\S(?:.*?\S)?)\*|`([^`]+)`/g;

function inline(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let end = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(end, m.index));
    end = m.index + m[0].length;
    if (m[1]) out.push(<strong key={m.index} className="font-semibold">{inline(m[1])}</strong>);
    else if (m[2]) out.push(<em key={m.index}>{m[2]}</em>);
    else out.push(<code key={m.index} className="rounded bg-soft px-1">{m[3]}</code>);
  }
  out.push(text.slice(end));
  return out;
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2">
      {parseBlocks(text).map((b, i) => {
        if (b.kind === 'p') {
          return (
            <p key={i} className="whitespace-pre-wrap">
              {inline(b.lines.join('\n'))}
            </p>
          );
        }
        const List = b.kind;
        return (
          <List key={i} className={`space-y-1 pl-4 marker:text-muted ${b.kind === 'ul' ? 'list-disc' : 'list-decimal'}`}>
            {b.lines.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
