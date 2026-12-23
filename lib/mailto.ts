/**
 * A mailto: link that opens the user's own email program with recipient,
 * subject and text filled in. Rey never sends an email itself: the user checks
 * the text and presses Send there.
 *
 * Spaces have to be %20 in these links, which encodeURIComponent takes care of
 * and URLSearchParams doesn't.
 */
const MAX_BODY_LEN = 10_000;

export function buildMailto({
  to,
  subject,
  body,
}: {
  to: string;
  subject: string;
  body: string;
}): string {
  if (!to) throw new Error('This contact has no email address in HubSpot.');

  const text =
    body.length > MAX_BODY_LEN ? `${body.slice(0, MAX_BODY_LEN)}\n\n[Shortened. Copy the full text from Rey.]` : body;
  const params: string[] = [];
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  // Mail programs expect CRLF line breaks in the body.
  if (text) params.push(`body=${encodeURIComponent(text.replace(/\r?\n/g, '\r\n'))}`);

  return `mailto:${encodeURIComponent(to).replace(/%40/g, '@')}${params.length ? `?${params.join('&')}` : ''}`;
}
