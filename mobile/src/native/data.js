import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { writeWorkspace, game } from '../../workspace';
export async function exportBackup(state) {
  const date = new Date(), time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(n => String(n).padStart(2, '0')).join('-');
  const text = writeWorkspace(state), name = `Wayfarer-Mobile-${game.dateKey(+date)}-${time}.json`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return;
  }
  const uri = FileSystem.cacheDirectory + name;
  await FileSystem.writeAsStringAsync(uri, text);
  await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Export Wayfarer backup' });
}
export async function chooseBackup() {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.size > 30 * 1024 * 1024) throw Error('Choose a backup under 30 MB.');
  return Platform.OS === 'web' ? await (await fetch(asset.uri)).text() : FileSystem.readAsStringAsync(asset.uri);
}
