/** The word in "#word=ship", or null. Text from a link is untrusted: only one plain English word gets through. */
export function wordFromHash(hash: string): string | null {
  const raw = new URLSearchParams(hash.replace(/^#/, '')).get('word');
  const word = raw?.trim().toLowerCase() ?? '';
  return /^[a-z][a-z']{0,29}$/.test(word) ? word : null;
}
