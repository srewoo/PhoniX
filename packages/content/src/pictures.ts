/**
 * Word pictures. Content stays emoji-keyed (`picture: "🐱"` on a word); the illustration for an emoji is a bundled PNG
 * (Microsoft Fluent Emoji, 3D, MIT; see `packages/audio/public/pictures/LICENSE`). The files are named by their code points.
 */

const VARIATION_SELECTOR = 0xfe0f;

/** Lowercase hex code points joined by "-", with the emoji variation selector dropped: "☀️" becomes "2600". */
export function pictureSlug(emoji: string): string {
  return [...emoji].map((c) => c.codePointAt(0) as number).filter((cp) => cp !== VARIATION_SELECTOR).map((cp) => cp.toString(16)).join('-');
}

/**
 * Where the bundled illustration lives, relative to the page (the web, extension and Android shells all serve the same
 * `pictures/` folder next to `audio/`). Never a network address.
 */
export const pictureSrc = (emoji: string): string => `pictures/${pictureSlug(emoji)}.png`;
