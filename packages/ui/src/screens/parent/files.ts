import type { SaveFile } from '../../state/deps';

/** True inside the Android app, where `<a download>` saves nothing. Capacitor sets `window.Capacitor`. */
export const inNativeShell = (): boolean => {
  const cap: unknown = (globalThis as { Capacitor?: unknown }).Capacitor;
  const probe = typeof cap === 'object' && cap !== null ? (cap as { isNativePlatform?: unknown }).isNativePlatform : undefined;
  return typeof probe === 'function' && (probe as () => unknown).call(cap) === true;
};

/** The browser way to save a file: a blob link that is clicked once. */
export const downloadFile: SaveFile = async (name, text, type) => {
  const url = URL.createObjectURL(new Blob([text], { type }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    // Revoked later: some browsers start the download after the click handler returns.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
};

export const readText = (file: File): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error ?? new Error('read failed'));
  reader.readAsText(file);
});
