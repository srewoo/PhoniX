import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * The Android way to save a backup: write it to the app's private cache, then open the share sheet so the grown-up chooses where it
 * goes (Files, Drive, an email). Needs no storage permission. Closing the sheet is a rejected promise, so it never counts as saved.
 */
export async function nativeSave(name: string, text: string): Promise<void> {
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: name, files: [uri], dialogTitle: 'Save your PhoniX file' });
}
