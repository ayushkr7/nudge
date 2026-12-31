import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { parseData } from './data';
import { load } from './store';
import type { AppData } from './types';

export const exportBackup = async (): Promise<void> => {
  const data = await load();
  const d = new Date();
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  const file = new File(Paths.cache, `nudge-backup-${day}.json`);
  if (file.exists) file.delete();
  file.create();
  await file.write(JSON.stringify(data, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your Nudge backup' });
};

/** Returns undefined when no file was chosen. Throws when the file is not a backup. */
export const pickBackup = async (): Promise<AppData | undefined> => {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream'], copyToCacheDirectory: true });
  if (result.canceled) return undefined;
  const text = await new File(result.assets[0].uri).text();
  try {
    return parseData(text);
  } catch {
    throw new Error('That file is not a Nudge backup. Nothing was changed.');
  }
};
