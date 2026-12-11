// Save backups as JSON files: download the current island, read one back from disk.
import { parseSave, type SaveData } from '../game/types';

export function downloadSave(data: SaveData, stageName: string) {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `nesos-${stageName.toLowerCase().replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function readSaveFile(file: File): Promise<SaveData | undefined> {
  return parseSave(await file.text());
}
