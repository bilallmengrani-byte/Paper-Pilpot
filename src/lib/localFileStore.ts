import { ALLOWED_STUDENT_FILE_MIME_TYPES, MAX_STUDENT_FILE_BYTES } from '@paperpilot/shared';

const DB_NAME = 'paperpilot_student_files';
const DB_VERSION = 1;
const STORE_NAME = 'files';

interface StoredFileRecord {
  key: string;
  userId: string;
  resourceId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  savedAt: string;
}

function buildFileKey(userId: string, resourceId: string): string {
  return `${userId}:${resourceId}`;
}

export function validateStudentPdfFile(file: File): { ok: true } | { ok: false; error: string } {
  const isPdfType =
    ALLOWED_STUDENT_FILE_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_STUDENT_FILE_MIME_TYPES)[number],
    ) || file.name.toLowerCase().endsWith('.pdf');

  if (!isPdfType) {
    return { ok: false, error: 'Only PDF files (.pdf) are supported for private student storage.' };
  }
  if (file.size <= 0) {
    return { ok: false, error: 'Selected PDF file is empty.' };
  }
  if (file.size > MAX_STUDENT_FILE_BYTES) {
    return { ok: false, error: 'PDF file exceeds the 25 MB browser storage limit.' };
  }
  return { ok: true };
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Unable to open private local file store.'));
  });
}

export async function saveStudentPdfFile(
  userId: string,
  resourceId: string,
  file: File,
): Promise<void> {
  const validation = validateStudentPdfFile(file);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const db = await openFileDb();
  const record: StoredFileRecord = {
    key: buildFileKey(userId, resourceId),
    userId,
    resourceId,
    fileName: file.name,
    mimeType: file.type || 'application/pdf',
    sizeBytes: file.size,
    blob: file,
    savedAt: new Date().toISOString(),
  };

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to store PDF file locally.'));
  });
}

export async function getStudentPdfBlob(userId: string, resourceId: string): Promise<Blob | null> {
  try {
    const db = await openFileDb();
    return await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(buildFileKey(userId, resourceId));
      req.onsuccess = () => {
        const record = req.result as StoredFileRecord | undefined;
        resolve(record?.blob ?? null);
      };
      req.onerror = () => reject(req.error ?? new Error('Unable to read local PDF file.'));
    });
  } catch {
    return null;
  }
}

export async function listStoredResourceIds(userId: string): Promise<Set<string>> {
  try {
    const db = await openFileDb();
    return await new Promise<Set<string>>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => {
        const prefix = `${userId}:`;
        const ids = new Set<string>();
        for (const rawKey of req.result) {
          if (typeof rawKey === 'string' && rawKey.startsWith(prefix)) {
            ids.add(rawKey.slice(prefix.length));
          }
        }
        resolve(ids);
      };
      req.onerror = () => reject(req.error ?? new Error('Unable to inspect local PDF files.'));
    });
  } catch {
    return new Set<string>();
  }
}

export async function deleteStudentPdfFile(userId: string, resourceId: string): Promise<void> {
  try {
    const db = await openFileDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(buildFileKey(userId, resourceId));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to remove local PDF file.'));
    });
  } catch {
    // Ignore cleanup errors if IndexedDB is unavailable
  }
}
