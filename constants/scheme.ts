// The light/dark choice. The colors are plain constants read once by every StyleSheet, so the choice is read
// synchronously before they load, and changing it reloads the app.
import { reloadAppAsync } from 'expo';
import { File, Paths } from 'expo-file-system';
import { Appearance, Platform } from 'react-native';

const KEY = 'cf.dark';
const web = Platform.OS === 'web';
const marker = () => new File(Paths.document, KEY); // exists = dark

const read = () => {
  try {
    return web ? typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1' : marker().exists;
  } catch {
    return false;
  }
};

export const isDark = read();
if (!web) Appearance.setColorScheme(isDark ? 'dark' : 'light'); // keyboard, alerts and system sheets

export async function setDark(on: boolean) {
  if (web) localStorage.setItem(KEY, on ? '1' : '0');
  else if (on) marker().create({ overwrite: true });
  else if (marker().exists) marker().delete();
  await reloadAppAsync();
}
