import { MAX_MEDIA_ITEMS } from '../types/log';

const GALLERY_DB_NAME = 'log_gallery_handles_v1';
const GALLERY_DB_VERSION = 2;
const GALLERY_STORE_NAME = 'handles';
const VAULT_STORE_NAME = 'vault_photos';
const GALLERY_HANDLE_KEY = 'primary-gallery-folder';

const MAX_SCAN_DEPTH = 3;
const MAX_SCANNED_IMAGES = 500;
const MAX_SCANNED_ENTRIES = 3000;
const MAX_VAULT_PHOTOS = 120;
const MAX_FOLDER_SYNC_TO_VAULT = 60;
const MAX_SINGLE_VAULT_PHOTO_BYTES = 12 * 1024 * 1024;

export const PICKER_CANCEL_MIN_WAIT_MS = 1500;

/**
 * Pure guard for mobile file-picker focus/visibility return races:
 * never cancel while files are already present on the input or before the
 * minimum grace window has elapsed after focus returns.
 */
export function shouldCancelPendingPicker(input: {
  elapsedMs: number;
  fileCount: number;
  minWaitMs?: number;
}): boolean {
  const minWait = input.minWaitMs ?? PICKER_CANCEL_MIN_WAIT_MS;
  if (input.fileCount > 0) return false;
  if (!Number.isFinite(input.elapsedMs) || input.elapsedMs < minWait) return false;
  return true;
}

const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.heic',
  '.heif',
  '.avif',
  '.bmp',
]);
const GENERIC_QUERY_TOKENS = new Set([
  'img',
  'dsc',
  'photo',
  'photos',
  'pic',
  'pics',
  'picture',
  'pictures',
  'image',
  'images',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'heic',
  'heif',
  'avif',
  'bmp',
  'file',
]);

interface DirectoryPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

interface GalleryFileHandleLike {
  kind: 'file';
  name: string;
  getFile: () => Promise<File>;
}

interface GalleryDirectoryHandleLike {
  kind: 'directory';
  name: string;
  values: () => AsyncIterable<GalleryFileHandleLike | GalleryDirectoryHandleLike>;
  queryPermission?: (descriptor?: DirectoryPermissionDescriptor) => Promise<PermissionState>;
  requestPermission?: (descriptor?: DirectoryPermissionDescriptor) => Promise<PermissionState>;
}

interface VaultPhotoRecord {
  id: string;
  name: string;
  searchPath: string;
  mimeType: string;
  lastModified: number;
  size: number;
  blob: Blob;
  importedAt: number;
}

export type GalleryPermissionState = 'granted' | 'prompt' | 'denied' | 'none';

export interface GalleryStatus {
  supported: boolean;
  connected: boolean;
  permissionState: GalleryPermissionState;
  folderName: string | null;
  blockedInIframe?: boolean;
  vaultCount: number;
  ready: boolean;
}

export interface GalleryScanOptions {
  count?: number;
  query?: string;
  pickLatest?: boolean;
  /** Optional 1-based position (1 = first/newest, 2 = second, 3 = third, etc.). */
  index?: number;
  /** Optional 1-based list of positions (e.g. [1, 3] for first and third). */
  indices?: number[];
  /** Sort direction before applying index/count. Defaults to 'latest' (newest first). */
  order?: 'latest' | 'oldest';
}

export interface GalleryScanResult {
  status:
    | 'attached'
    | 'not_supported'
    | 'not_connected'
    | 'permission_prompt'
    | 'permission_denied'
    | 'empty';
  files: File[];
  folderName?: string;
  availableCount?: number;
  blockedInIframe?: boolean;
  source?: 'folder' | 'vault';
}

let confirmedIframeBlock = false;

function isEmbeddedCrossOriginIframe(): boolean {
  if (confirmedIframeBlock) return true;
  if (typeof window === 'undefined') return false;
  try {
    if (window.self === window.top) return false;
    void window.top?.location.href;
    return false;
  } catch {
    return true;
  }
}

function getDirectoryPicker():
  | ((options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
    }) => Promise<GalleryDirectoryHandleLike>)
  | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    showDirectoryPicker?: (options?: {
      id?: string;
      mode?: 'read' | 'readwrite';
      startIn?: 'desktop' | 'documents' | 'downloads' | 'music' | 'pictures' | 'videos';
    }) => Promise<GalleryDirectoryHandleLike>;
  };
  return typeof win.showDirectoryPicker === 'function' ? win.showDirectoryPicker.bind(window) : null;
}

export function isGalleryFolderSupported(): boolean {
  return getDirectoryPicker() !== null;
}

let handlesDbPromise: Promise<IDBDatabase> | null = null;

function openHandlesDb(): Promise<IDBDatabase> {
  if (handlesDbPromise) return handlesDbPromise;
  handlesDbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      handlesDbPromise = null;
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(GALLERY_DB_NAME, GALLERY_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(GALLERY_STORE_NAME)) {
        db.createObjectStore(GALLERY_STORE_NAME);
      }
      if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
        const vault = db.createObjectStore(VAULT_STORE_NAME, { keyPath: 'id' });
        vault.createIndex('lastModified', 'lastModified', { unique: false });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        handlesDbPromise = null;
      };
      db.onclose = () => {
        handlesDbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      handlesDbPromise = null;
      reject(req.error ?? new Error('Failed to open gallery store'));
    };
  });
  return handlesDbPromise;
}

let cachedGalleryHandle: GalleryDirectoryHandleLike | null = null;
let cachedPermissionState: GalleryPermissionState = 'none';
let handleCacheHydrated = false;
let activeSyncPromise: Promise<{
  ok: boolean;
  total: number;
  quotaExceeded?: boolean;
  permissionLost?: boolean;
  folderMissing?: boolean;
}> | null = null;
let lastSilentSyncAtMs = 0;
let syncGeneration = 0;
const SILENT_SYNC_COOLDOWN_MS = 60_000;

async function saveGalleryHandle(handle: GalleryDirectoryHandleLike): Promise<void> {
  const db = await openHandlesDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(GALLERY_STORE_NAME, 'readwrite');
    tx.objectStore(GALLERY_STORE_NAME).put(handle, GALLERY_HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save gallery handle'));
  });
  cachedGalleryHandle = handle;
  cachedPermissionState = 'granted';
  handleCacheHydrated = true;
}

async function loadGalleryHandle(): Promise<GalleryDirectoryHandleLike | null> {
  if (handleCacheHydrated) return cachedGalleryHandle;
  try {
    const db = await openHandlesDb();
    const handle = await new Promise<GalleryDirectoryHandleLike | null>((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, 'readonly');
      const req = tx.objectStore(GALLERY_STORE_NAME).get(GALLERY_HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as GalleryDirectoryHandleLike | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read gallery handle'));
    });
    cachedGalleryHandle = handle;
    handleCacheHydrated = true;
    return handle;
  } catch {
    return null;
  }
}

export async function clearGalleryHandle(): Promise<void> {
  syncGeneration += 1;
  cachedGalleryHandle = null;
  cachedPermissionState = 'none';
  handleCacheHydrated = true;
  lastSilentSyncAtMs = 0;
  try {
    const db = await openHandlesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, 'readwrite');
      tx.objectStore(GALLERY_STORE_NAME).delete(GALLERY_HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear gallery handle'));
    });
  } catch {
    // ignore
  }
}

function makeVaultPhotoId(file: File): string {
  return `${file.name.toLowerCase()}::${file.lastModified}::${file.size}`;
}

const MAX_SESSION_PICKED_PHOTOS = 24;
const sessionPickedPhotos: Array<{ file: File; searchPath: string }> = [];

/**
 * Keeps recently picked image files in memory for the current session so
 * hands-free vault lookup still works on devices/iframes where IndexedDB
 * storage fails or is restricted.
 */
export function rememberSessionPhotos(files: File[]): void {
  const now = Date.now();
  for (const file of files) {
    if (!isImageFile(file) || file.size <= 0) continue;
    const id = makeVaultPhotoId(file);
    const existingIdx = sessionPickedPhotos.findIndex((item) => makeVaultPhotoId(item.file) === id);
    const entry = {
      file:
        Number.isFinite(file.lastModified) && file.lastModified > 0
          ? file
          : new File([file], file.name, { type: inferImageMimeType(file), lastModified: now }),
      searchPath: file.name.toLowerCase(),
    };
    if (existingIdx >= 0) {
      sessionPickedPhotos.splice(existingIdx, 1);
    }
    sessionPickedPhotos.unshift(entry);
  }
  if (sessionPickedPhotos.length > MAX_SESSION_PICKED_PHOTOS) {
    sessionPickedPhotos.length = MAX_SESSION_PICKED_PHOTOS;
  }
}

function scanSessionPickedImages(options: GalleryScanOptions): GalleryScanResult | null {
  if (sessionPickedPhotos.length === 0) return null;
  const { candidates, picked } = selectCandidates(sessionPickedPhotos, options);
  if (picked.length === 0) {
    return {
      status: 'empty',
      files: [],
      folderName: 'Saved Photos',
      availableCount: candidates.length,
      source: 'vault',
    };
  }
  return {
    status: 'attached',
    files: picked,
    folderName: 'Saved Photos',
    availableCount: candidates.length,
    source: 'vault',
  };
}

function mightBeImageByName(name: string): boolean {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return true;
  return IMAGE_EXTENSIONS.has(name.slice(dot).toLowerCase());
}

function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const dot = file.name.lastIndexOf('.');
  if (dot < 0) return false;
  return IMAGE_EXTENSIONS.has(file.name.slice(dot).toLowerCase());
}

function inferImageMimeType(file: File): string {
  if (file.type && file.type.startsWith('image/')) return file.type;
  const dot = file.name.lastIndexOf('.');
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : '';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.heic') return 'image/heic';
  if (ext === '.heif') return 'image/heif';
  if (ext === '.avif') return 'image/avif';
  if (ext === '.bmp') return 'image/bmp';
  return 'image/jpeg';
}

async function getAllVaultRecords(): Promise<VaultPhotoRecord[]> {
  try {
    const db = await openHandlesDb();
    return await new Promise<VaultPhotoRecord[]>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const req = tx.objectStore(VAULT_STORE_NAME).getAll();
      req.onsuccess = () => resolve((Array.isArray(req.result) ? req.result : []) as VaultPhotoRecord[]);
      req.onerror = () => reject(req.error ?? new Error('Failed to read gallery vault'));
    });
  } catch {
    return [];
  }
}

export async function getGalleryVaultCount(): Promise<number> {
  let idbCount = 0;
  try {
    const db = await openHandlesDb();
    idbCount = await new Promise<number>((resolve) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const req = tx.objectStore(VAULT_STORE_NAME).count();
      req.onsuccess = () => resolve(typeof req.result === 'number' ? req.result : 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    idbCount = 0;
  }
  return idbCount > 0 ? idbCount : sessionPickedPhotos.length;
}

/**
 * Metadata-only newest timestamp from the vault using the `lastModified` key
 * cursor — never loads photo blobs into memory.
 */
async function getNewestVaultLastModified(): Promise<number> {
  try {
    const db = await openHandlesDb();
    return await new Promise<number>((resolve) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(VAULT_STORE_NAME);
      if (!store.indexNames.contains('lastModified')) {
        resolve(0);
        return;
      }
      const req = store.index('lastModified').openKeyCursor(null, 'prev');
      req.onsuccess = () => {
        const cursor = req.result;
        const key = cursor ? Number(cursor.key) : 0;
        resolve(Number.isFinite(key) && key > 0 ? key : 0);
      };
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

/**
 * Pure permission resolver so silent-sync eligibility can be unit-tested
 * without IndexedDB or the File System Access API.
 */
export async function resolveGalleryPermission(
  handle: Pick<GalleryDirectoryHandleLike, 'queryPermission'> | null | undefined,
): Promise<GalleryPermissionState> {
  if (!handle) return 'none';
  if (typeof handle.queryPermission !== 'function') return 'granted';
  try {
    const state = await handle.queryPermission({ mode: 'read' });
    if (state === 'granted') return 'granted';
    if (state === 'denied') return 'denied';
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

/**
 * Pure gate deciding whether a silent sync should read/write vault blobs.
 * Avoids expensive `objectStore.getAll()` blob reads when nothing in the
 * folder is newer than the newest vaulted photo or inside the cooldown window.
 */
export function shouldSyncFolderToVault(input: {
  newestFolderMs: number;
  newestVaultMs: number;
  lastSyncAtMs: number;
  nowMs: number;
  cooldownMs?: number;
}): boolean {
  const cooldown = input.cooldownMs ?? SILENT_SYNC_COOLDOWN_MS;
  if (input.lastSyncAtMs > 0 && input.nowMs - input.lastSyncAtMs < cooldown) return false;
  if (!Number.isFinite(input.newestFolderMs) || input.newestFolderMs <= 0) return false;
  if (!Number.isFinite(input.newestVaultMs) || input.newestVaultMs <= 0) return true;
  return input.newestFolderMs > input.newestVaultMs;
}

export async function clearGalleryVault(): Promise<void> {
  syncGeneration += 1;
  sessionPickedPhotos.length = 0;
  try {
    const db = await openHandlesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
      tx.objectStore(VAULT_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear gallery vault'));
    });
  } catch {
    // ignore
  }
}

async function writeItemsToVault(
  items: Array<{ file: File; searchPath?: string }>,
  options?: { materializeBlob?: boolean },
): Promise<{ added: number; total: number; skippedOversize: number; quotaExceeded?: boolean }> {
  const imageItems = items.filter((item) => isImageFile(item.file) && item.file.size > 0);
  const valid = imageItems.filter((item) => item.file.size <= MAX_SINGLE_VAULT_PHOTO_BYTES);
  const skippedOversize = imageItems.length - valid.length;
  if (valid.length === 0) {
    return { added: 0, total: await getGalleryVaultCount(), skippedOversize };
  }

  try {
    const db = await openHandlesDb();
    const existing = await getAllVaultRecords();
    const existingById = new Map<string, VaultPhotoRecord>();
    for (const rec of existing) existingById.set(rec.id, rec);

    const now = Date.now();
    const mergedMeta = new Map<
      string,
      {
        id: string;
        existing?: VaultPhotoRecord;
        file?: File;
        name: string;
        searchPath: string;
        mimeType: string;
        lastModified: number;
        size: number;
      }
    >();

    for (const rec of existing) {
      mergedMeta.set(rec.id, {
        id: rec.id,
        existing: rec,
        name: rec.name,
        searchPath: rec.searchPath || rec.name.toLowerCase(),
        mimeType: rec.mimeType || 'image/jpeg',
        lastModified: rec.lastModified,
        size: rec.size,
      });
    }

    for (const item of valid) {
      const f = item.file;
      const id = makeVaultPhotoId(f);
      const prev = existingById.get(id);
      const candidatePath = (item.searchPath || f.name).toLowerCase();
      if (prev) {
        if (candidatePath.length > (prev.searchPath || '').length) {
          mergedMeta.set(id, {
            id,
            existing: prev,
            name: prev.name,
            searchPath: candidatePath,
            mimeType: prev.mimeType || inferImageMimeType(f),
            lastModified: prev.lastModified,
            size: prev.size,
          });
        }
        continue;
      }
      mergedMeta.set(id, {
        id,
        file: f,
        name: f.name,
        searchPath: candidatePath,
        mimeType: inferImageMimeType(f),
        lastModified: Number.isFinite(f.lastModified) ? f.lastModified : now,
        size: f.size,
      });
    }

    const sortedAll = Array.from(mergedMeta.values()).sort((a, b) => b.lastModified - a.lastModified);
    const keepMeta = sortedAll.slice(0, MAX_VAULT_PHOTOS);
    const dropIds = sortedAll.slice(MAX_VAULT_PHOTOS).map((r) => r.id);

    const toPut: VaultPhotoRecord[] = [];
    let added = 0;

    for (const meta of keepMeta) {
      if (meta.file) {
        // Materialize folder-backed Files into standalone Blobs so they remain readable
        // in IndexedDB even after Chromium resets directory permission on page reload.
        let storedBlob: Blob = meta.file;
        if (options?.materializeBlob) {
          try {
            const bytes = await meta.file.arrayBuffer();
            storedBlob = new Blob([bytes], { type: meta.mimeType });
          } catch {
            continue;
          }
        }
        added += 1;
        toPut.push({
          id: meta.id,
          name: meta.name,
          searchPath: meta.searchPath,
          mimeType: meta.mimeType,
          lastModified: meta.lastModified,
          size: meta.size,
          blob: storedBlob,
          importedAt: now,
        });
      } else if (meta.existing && meta.searchPath !== (meta.existing.searchPath || '')) {
        toPut.push({
          ...meta.existing,
          searchPath: meta.searchPath,
        });
      }
    }

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VAULT_STORE_NAME);
      for (const rec of toPut) {
        store.put(rec);
      }
      for (const id of dropIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to write gallery vault'));
    });

    const finalCount = await getGalleryVaultCount();
    return { added, total: finalCount, skippedOversize };
  } catch (err) {
    const quotaExceeded = err instanceof DOMException && err.name === 'QuotaExceededError';
    return { added: 0, total: await getGalleryVaultCount(), skippedOversize, quotaExceeded };
  }
}

/**
 * One-time local import into the private on-device Gallery Vault.
 * Works on desktop, Android, iPhone Safari, and embedded preview iframes,
 * and never asks for folder permission again across page reloads.
 */
export async function importFilesToGalleryVault(
  files: FileList | File[],
): Promise<{ added: number; total: number; skippedOversize: number; quotaExceeded?: boolean }> {
  const list = Array.from(files);
  const validForSession = list.filter(
    (file) => isImageFile(file) && file.size > 0 && file.size <= MAX_SINGLE_VAULT_PHOTO_BYTES,
  );
  if (validForSession.length > 0) {
    rememberSessionPhotos(validForSession);
  }
  const arr = list.map((file) => ({ file, searchPath: file.name.toLowerCase() }));
  return writeItemsToVault(arr, { materializeBlob: true });
}

async function collectImagesRecursive(
  dir: GalleryDirectoryHandleLike,
  depth: number,
  prefix: string,
  bucket: Array<{ file: File; searchPath: string }>,
  state: { seenEntries: number },
): Promise<void> {
  if (bucket.length >= MAX_SCANNED_IMAGES || state.seenEntries >= MAX_SCANNED_ENTRIES) return;

  for await (const entry of dir.values()) {
    if (bucket.length >= MAX_SCANNED_IMAGES || state.seenEntries >= MAX_SCANNED_ENTRIES) break;
    state.seenEntries += 1;
    if (entry.kind === 'file') {
      if (!mightBeImageByName(entry.name)) continue;
      try {
        const file = await entry.getFile();
        if (isImageFile(file)) {
          bucket.push({
            file,
            searchPath: `${prefix}${file.name}`.toLowerCase(),
          });
        }
      } catch {
        // Skip unreadable files cleanly
      }
    } else if (entry.kind === 'directory' && depth < MAX_SCAN_DEPTH) {
      try {
        await collectImagesRecursive(entry, depth + 1, `${prefix}${entry.name}/`, bucket, state);
      } catch {
        // Skip restricted subfolders cleanly
      }
    }
  }
}

async function syncFolderToVaultDetailed(
  handle: GalleryDirectoryHandleLike,
  options?: { onlyIfNewer?: boolean },
): Promise<{
  ok: boolean;
  total: number;
  skipped?: boolean;
  quotaExceeded?: boolean;
  permissionLost?: boolean;
  folderMissing?: boolean;
}> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  const run = (async () => {
    const gen = syncGeneration;
    const collected: Array<{ file: File; searchPath: string }> = [];
    try {
      await collectImagesRecursive(handle, 0, '', collected, { seenEntries: 0 });
      if (gen !== syncGeneration) {
        return { ok: false, total: 0 };
      }
      collected.sort((a, b) => b.file.lastModified - a.file.lastModified);
      if (options?.onlyIfNewer) {
        const newestFolderMs = collected[0]?.file.lastModified ?? 0;
        const newestVaultMs = await getNewestVaultLastModified();
        if (
          !shouldSyncFolderToVault({
            newestFolderMs,
            newestVaultMs,
            lastSyncAtMs: lastSilentSyncAtMs,
            nowMs: Date.now(),
          })
        ) {
          lastSilentSyncAtMs = Date.now();
          return { ok: false, total: await getGalleryVaultCount(), skipped: true };
        }
      }
      const res = await writeItemsToVault(collected.slice(0, MAX_FOLDER_SYNC_TO_VAULT), {
        materializeBlob: true,
      });
      if (gen !== syncGeneration) {
        return { ok: false, total: 0 };
      }
      if (res.quotaExceeded) {
        return { ok: false, total: res.total, quotaExceeded: true };
      }
      lastSilentSyncAtMs = Date.now();
      return { ok: true, total: res.total };
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      const permissionLost = name === 'NotAllowedError' || name === 'SecurityError';
      const folderMissing = name === 'NotFoundError';
      if (permissionLost) {
        cachedPermissionState = 'prompt';
      }
      return {
        ok: false,
        total: await getGalleryVaultCount(),
        permissionLost,
        folderMissing,
      };
    } finally {
      activeSyncPromise = null;
    }
  })();
  activeSyncPromise = run;
  return run;
}

async function syncFolderToVault(handle: GalleryDirectoryHandleLike): Promise<number> {
  const res = await syncFolderToVaultDetailed(handle);
  return res.total;
}

function selectCandidates(
  collected: Array<{ file: File; searchPath: string }>,
  options: GalleryScanOptions,
): { candidates: Array<{ file: File; searchPath: string }>; picked: File[] } {
  const sorted = [...collected];
  if (options.order === 'oldest') {
    sorted.sort((a, b) => a.file.lastModified - b.file.lastModified);
  } else {
    sorted.sort((a, b) => b.file.lastModified - a.file.lastModified);
  }

  const rawQuery = options.query?.trim().toLowerCase() ?? '';
  const strippedQuery = rawQuery.replace(/\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i, '');
  const rawTokens = strippedQuery
    .split(/[\s,._-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const specificTokens = rawTokens.filter((t) => !GENERIC_QUERY_TOKENS.has(t));
  const tokens = specificTokens.length > 0 ? specificTokens : rawTokens;

  let candidates = sorted;
  if (tokens.length > 0) {
    const exactPathMatches = sorted.filter((item) => item.searchPath.includes(rawQuery));
    const allTokenMatches =
      exactPathMatches.length > 0
        ? exactPathMatches
        : sorted.filter((item) => tokens.every((tok) => item.searchPath.includes(tok)));
    const anyTokenMatches =
      allTokenMatches.length > 0
        ? allTokenMatches
        : sorted.filter((item) => tokens.some((tok) => item.searchPath.includes(tok)));
    if (anyTokenMatches.length > 0) {
      candidates = anyTokenMatches;
    } else if (!options.pickLatest) {
      return { candidates: [], picked: [] };
    }
  }

  const requestedIndices: number[] = [];
  if (Array.isArray(options.indices) && options.indices.length > 0) {
    for (const raw of options.indices) {
      if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
        const idx = Math.round(raw);
        if (!requestedIndices.includes(idx)) requestedIndices.push(idx);
      }
    }
  } else if (typeof options.index === 'number' && Number.isFinite(options.index) && options.index >= 1) {
    requestedIndices.push(Math.round(options.index));
  }

  let picked: File[];
  if (requestedIndices.length > 0) {
    picked = requestedIndices
      .slice(0, MAX_MEDIA_ITEMS)
      .map((oneBased) => candidates[oneBased - 1]?.file)
      .filter((f): f is File => Boolean(f));
  } else {
    const requestedCount =
      typeof options.count === 'number' && Number.isFinite(options.count)
        ? Math.round(options.count)
        : 1;
    const limit = Math.min(MAX_MEDIA_ITEMS, Math.max(1, requestedCount));
    picked = candidates.slice(0, limit).map((item) => item.file);
  }

  return { candidates, picked };
}

async function scanVaultImages(options: GalleryScanOptions): Promise<GalleryScanResult | null> {
  const records = await getAllVaultRecords();
  if (records.length === 0) return null;

  const collected = records.map((rec) => ({
    file: new File([rec.blob], rec.name, {
      type: rec.mimeType || 'image/jpeg',
      lastModified: rec.lastModified,
    }),
    searchPath: rec.searchPath || rec.name.toLowerCase(),
  }));

  const { candidates, picked } = selectCandidates(collected, options);
  if (picked.length === 0) {
    return {
      status: 'empty',
      files: [],
      folderName: 'Saved Photos',
      availableCount: candidates.length,
      source: 'vault',
    };
  }

  return {
    status: 'attached',
    files: picked,
    folderName: 'Saved Photos',
    availableCount: candidates.length,
    source: 'vault',
  };
}

export async function connectGalleryFolder(): Promise<{
  connected: boolean;
  folderName: string | null;
  vaultCount?: number;
  cancelled?: boolean;
  denied?: boolean;
  blockedInIframe?: boolean;
}> {
  const existingHandle = await loadGalleryHandle();
  if (existingHandle && typeof existingHandle.queryPermission === 'function') {
    try {
      const currentPerm = await existingHandle.queryPermission({ mode: 'read' });
      if (currentPerm === 'granted') {
        confirmedIframeBlock = false;
        const vaultCount = await syncFolderToVault(existingHandle);
        return { connected: true, folderName: existingHandle.name || 'Photos', vaultCount };
      }
      if (currentPerm === 'prompt' && typeof existingHandle.requestPermission === 'function') {
        const nextPerm = await existingHandle.requestPermission({ mode: 'read' });
        if (nextPerm === 'granted') {
          confirmedIframeBlock = false;
          const vaultCount = await syncFolderToVault(existingHandle);
          return { connected: true, folderName: existingHandle.name || 'Photos', vaultCount };
        }
        if (nextPerm === 'denied') {
          return {
            connected: false,
            folderName: existingHandle.name || 'Photos',
            denied: true,
          };
        }
      }
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'AbortError') {
        return {
          connected: false,
          folderName: existingHandle.name || 'Photos',
          cancelled: true,
        };
      }
    }
  }

  const picker = getDirectoryPicker();
  if (!picker) {
    return { connected: false, folderName: null };
  }

  try {
    const handle = await picker({
      id: 'log-gallery',
      mode: 'read',
      startIn: 'pictures',
    });
    await saveGalleryHandle(handle);
    confirmedIframeBlock = false;
    // Immediately copy newest photos into the private local Vault so future reloads
    // never require re-granting folder permission for hands-free picking.
    const vaultCount = await syncFolderToVault(handle);
    return { connected: true, folderName: handle.name || 'Photos', vaultCount };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const message = err instanceof Error ? err.message.toLowerCase() : '';
    const isCancel = name === 'AbortError';
    const blockedInIframe =
      !isCancel &&
      (name === 'SecurityError' ||
        message.includes('cross origin') ||
        message.includes('sub frame'));
    if (blockedInIframe) {
      confirmedIframeBlock = true;
    }
    return {
      connected: false,
      folderName: existingHandle?.name ?? null,
      cancelled: isCancel,
      denied: name === 'NotAllowedError',
      blockedInIframe,
    };
  }
}

export async function getConnectedGalleryStatus(): Promise<GalleryStatus> {
  const [supported, vaultCount] = await Promise.all([
    Promise.resolve(isGalleryFolderSupported()),
    getGalleryVaultCount(),
  ]);
  const blockedInIframe = isEmbeddedCrossOriginIframe();

  if (!supported) {
    return {
      supported: false,
      connected: false,
      permissionState: 'none',
      folderName: null,
      blockedInIframe,
      vaultCount,
      ready: vaultCount > 0,
    };
  }

  const handle = await loadGalleryHandle();
  if (!handle) {
    return {
      supported: true,
      connected: false,
      permissionState: 'none',
      folderName: null,
      blockedInIframe,
      vaultCount,
      ready: vaultCount > 0,
    };
  }

  const permissionState = await resolveGalleryPermission(handle);
  const folderGranted = permissionState === 'granted';
  cachedPermissionState = permissionState;
  return {
    supported: true,
    connected: folderGranted,
    permissionState,
    folderName: handle.name || 'Photos',
    blockedInIframe,
    vaultCount,
    ready: folderGranted || vaultCount > 0,
  };
}

/**
 * Silent vault sync — the "sync automatically" path.
 *
 * When the parent chose "Allow on every visit" in Chrome's folder prompt, the
 * permission survives a reload: queryPermission() answers 'granted' with no
 * prompt at all. Then the newest photos can be copied into the vault on app
 * open, on focus and on a timer without asking anyone anything.
 *
 * Returns the vault count when a silent sync actually succeeded, or null when
 * unsupported, inside a restricted iframe, lapsed, cooled down, or the folder
 * read failed. It never calls requestPermission — that needs a tap.
 */
export async function autoSyncGalleryVault(): Promise<number | null> {
  if (!isGalleryFolderSupported() || isEmbeddedCrossOriginIframe()) return null;
  if (lastSilentSyncAtMs > 0 && Date.now() - lastSilentSyncAtMs < SILENT_SYNC_COOLDOWN_MS) {
    return null;
  }
  const handle = await loadGalleryHandle();
  if (!handle || typeof handle.queryPermission !== 'function') return null;
  try {
    const perm = await resolveGalleryPermission(handle);
    cachedPermissionState = perm;
    if (perm !== 'granted') return null;
    const res = await syncFolderToVaultDetailed(handle, { onlyIfNewer: true });
    return res.ok ? res.total : null;
  } catch {
    return null;
  }
}

/**
 * The one-tap re-grant. Browsers only allow requestPermission() synchronously
 * inside a user gesture, so we read the cached handle without awaiting IndexedDB
 * first — preserving transient user activation. Returns true only when a lapsed
 * prompt was granted AND the sync succeeded.
 */
export async function resumeGalleryPermissionOnGesture(): Promise<boolean> {
  if (!isGalleryFolderSupported() || isEmbeddedCrossOriginIframe()) return false;
  if (!handleCacheHydrated || !cachedGalleryHandle) return false;
  if (cachedPermissionState !== 'prompt') return false;
  const handle = cachedGalleryHandle;
  if (typeof handle.requestPermission !== 'function') return false;
  try {
    const next = await handle.requestPermission({ mode: 'read' });
    cachedPermissionState = next === 'granted' ? 'granted' : next === 'denied' ? 'denied' : 'prompt';
    if (next !== 'granted') return false;
    const res = await syncFolderToVaultDetailed(handle);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Deterministic 2-tier gallery reader:
 *  1) If a live folder handle is currently granted, read fresh photos AND silently refresh the local Vault.
 *  2) Otherwise (after page reload, on mobile, or inside an iframe), fall straight back to the private
 *     one-time local Gallery Vault with ZERO permission prompts.
 */
export async function scanAndPickGalleryImages(
  options: GalleryScanOptions = {},
): Promise<GalleryScanResult> {
  const blockedInIframe = isEmbeddedCrossOriginIframe();
  const supported = isGalleryFolderSupported();
  const handle = supported ? await loadGalleryHandle() : null;

  let folderFailure: GalleryScanResult['status'] | null = null;
  let folderName: string | undefined = handle?.name || undefined;

  if (!supported) {
    folderFailure = 'not_supported';
  } else if (!handle) {
    folderFailure = 'not_connected';
  } else {
    let canReadFolder = true;
    if (typeof handle.queryPermission === 'function') {
      try {
        const perm = await handle.queryPermission({ mode: 'read' });
        if (perm !== 'granted') {
          canReadFolder = false;
          folderFailure = perm === 'denied' ? 'permission_denied' : 'permission_prompt';
        }
      } catch {
        canReadFolder = false;
        folderFailure = 'permission_prompt';
      }
    }

    if (canReadFolder) {
      const collected: Array<{ file: File; searchPath: string }> = [];
      try {
        await collectImagesRecursive(handle, 0, '', collected, { seenEntries: 0 });
        if (collected.length > 0) {
          // Keep the local Vault fresh in the background whenever live permission is granted
          const sortedForSync = [...collected].sort((a, b) => b.file.lastModified - a.file.lastModified);
          void writeItemsToVault(sortedForSync.slice(0, MAX_FOLDER_SYNC_TO_VAULT), {
            materializeBlob: true,
          }).catch(() => {});

          const { candidates, picked } = selectCandidates(collected, options);
          if (picked.length === 0) {
            return {
              status: 'empty',
              files: [],
              folderName: handle.name,
              availableCount: candidates.length,
              source: 'folder',
            };
          }
          return {
            status: 'attached',
            files: picked,
            folderName: handle.name,
            availableCount: candidates.length,
            source: 'folder',
          };
        }
        // If live folder is empty, fall through to Tier 2 so saved Vault photos stay usable!
        folderFailure = 'empty';
      } catch {
        folderFailure = 'permission_prompt';
      }
    }
  }

  // Tier 2: One-time local Gallery Vault (zero re-permissions, works across reloads & devices!)
  const vaultResult = await scanVaultImages(options);
  if (vaultResult) {
    return vaultResult;
  }

  // Tier 3: A photo picked earlier in this session, when IndexedDB could not store it.
  const sessionResult = scanSessionPickedImages(options);
  if (sessionResult) {
    return sessionResult;
  }

  return {
    status: folderFailure ?? 'not_connected',
    files: [],
    ...(folderName ? { folderName } : {}),
    ...(folderFailure === 'empty' ? { availableCount: 0, source: 'folder' as const } : {}),
    blockedInIframe,
  };
}
