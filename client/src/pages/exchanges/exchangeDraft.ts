import type { RoomSetup } from "./types";

export interface Draft extends RoomSetup {
  title: string;
  body: string;
  durationMinutes: string;
  voiceEnabled: boolean;
  files: File[];
}
let opening: Promise<IDBDatabase> | undefined;
function database() {
  if (!opening)
    opening = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("ccc-exchange-composer", 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("drafts");
        request.result.createObjectStore("files");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((reason) => {
      opening = undefined;
      throw reason;
    });
  return opening;
}
export async function loadDraft(key: string): Promise<Draft | undefined> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["drafts", "files"]);
    const draft = tx.objectStore("drafts").get(key);
    const files = tx.objectStore("files").get(key);
    tx.oncomplete = () =>
      resolve(
        draft.result
          ? { ...draft.result, files: files.result ?? [] }
          : undefined,
      );
    tx.onabort = () => reject(tx.error);
  });
}
export async function persistDraft(
  key: string,
  draft: Draft | null,
  writeFiles = true,
) {
  const db = await database();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["drafts", "files"], "readwrite");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
    if (!draft) {
      tx.objectStore("drafts").delete(key);
      tx.objectStore("files").delete(key);
      return;
    }
    const { files, ...fields } = draft;
    tx.objectStore("drafts").put(fields, key);
    if (writeFiles) tx.objectStore("files").put(files, key);
  });
}
