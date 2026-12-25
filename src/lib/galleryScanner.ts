import { MAX_MEDIA_ITEMS } from '../types/log';

const GALLERY_DB_NAME = 'log_gallery_handles_v1';
const GALLERY_STORE_NAME = 'handles';
const GALLERY_HANDLE_KEY = 'primary-gallery-folder';
const MAX_SCAN_DEPTH = 2;
const MAX_SCANNED_IMAGES = 150;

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

export type GalleryPermissionState = 'granted' | 'prompt' | 'denied' | 'none';

export interface GalleryStatus {
  supported: boolean;
  connected: boolean;
  permissionState: GalleryPermissionState;
  folderName: string | null;
  blockedInIframe?: boolean;
}

export interface GalleryScanOptions {
  count?: number;
  query?: string;
  pickLatest?: boolean;
}

export interface GalleryScanResult {
  status: 'attached' | 'not_supported' | 'not_connected' | 'permission_denied' | 'empty';
  files: File[];
  folderName?: string;
}

function isEmbeddedCrossOriginIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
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

function openHandlesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(GALLERY_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(GALLERY_STORE_NAME)) {
        db.createObjectStore(GALLERY_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open gallery handle store'));
  });
}

async function saveGalleryHandle(handle: GalleryDirectoryHandleLike): Promise<void> {
  const db = await openHandlesDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(GALLERY_STORE_NAME, 'readwrite');
    tx.objectStore(GALLERY_STORE_NAME).put(handle, GALLERY_HANDLE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save gallery handle'));
  });
}

async function loadGalleryHandle(): Promise<GalleryDirectoryHandleLike | null> {
  try {
    const db = await openHandlesDb();
    return await new Promise<GalleryDirectoryHandleLike | null>((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE_NAME, 'readonly');
      const req = tx.objectStore(GALLERY_STORE_NAME).get(GALLERY_HANDLE_KEY);
      req.onsuccess = () => resolve((req.result as GalleryDirectoryHandleLike | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read gallery handle'));
    });
  } catch {
    return null;
  }
}

function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  const dot = file.name.lastIndexOf('.');
  if (dot < 0) return false;
  return IMAGE_EXTENSIONS.has(file.name.slice(dot).toLowerCase());
}

async function collectImagesRecursive(
  dir: GalleryDirectoryHandleLike,
  depth: number,
  prefix: string,
  bucket: Array<{ file: File; searchPath: string }>,
): Promise<void> {
  if (bucket.length >= MAX_SCANNED_IMAGES) return;

  for await (const entry of dir.values()) {
    if (bucket.length >= MAX_SCANNED_IMAGES) break;
    if (entry.kind === 'file') {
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
        await collectImagesRecursive(entry, depth + 1, `${prefix}${entry.name}/`, bucket);
      } catch {
        // Skip restricted subfolders cleanly
      }
    }
  }
}

export async function connectGalleryFolder(): Promise<{
  connected: boolean;
  folderName: string | null;
  cancelled?: boolean;
  blockedInIframe?: boolean;
}> {
  const existingHandle = await loadGalleryHandle();
  if (existingHandle && typeof existingHandle.queryPermission === 'function') {
    try {
      const currentPerm = await existingHandle.queryPermission({ mode: 'read' });
      if (currentPerm === 'prompt' && typeof existingHandle.requestPermission === 'function') {
        const nextPerm = await existingHandle.requestPermission({ mode: 'read' });
        if (nextPerm === 'granted') {
          return { connected: true, folderName: existingHandle.name || 'Photos' };
        }
      }
    } catch {
      // Fall through to full folder picker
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
    return { connected: true, folderName: handle.name || 'Photos' };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    const message = err instanceof Error ? err.message.toLowerCase() : '';
    const blockedInIframe =
      name === 'SecurityError' ||
      message.includes('cross origin') ||
      message.includes('sub frame') ||
      isEmbeddedCrossOriginIframe();
    return {
      connected: false,
      folderName: existingHandle?.name ?? null,
      cancelled: name === 'AbortError',
      blockedInIframe,
    };
  }
}

export async function getConnectedGalleryStatus(): Promise<GalleryStatus> {
  const supported = isGalleryFolderSupported();
  if (!supported) {
    return {
      supported: false,
      connected: false,
      permissionState: 'none',
      folderName: null,
      blockedInIframe: isEmbeddedCrossOriginIframe(),
    };
  }
  const handle = await loadGalleryHandle();
  if (!handle) {
    return {
      supported: true,
      connected: false,
      permissionState: 'none',
      folderName: null,
      blockedInIframe: isEmbeddedCrossOriginIframe(),
    };
  }

  let permissionState: GalleryPermissionState = 'granted';
  if (typeof handle.queryPermission === 'function') {
    try {
      const state = await handle.queryPermission({ mode: 'read' });
      permissionState = state === 'granted' ? 'granted' : state === 'denied' ? 'denied' : 'prompt';
    } catch {
      permissionState = 'prompt';
    }
  }

  return {
    supported: true,
    connected: permissionState === 'granted',
    permissionState,
    folderName: handle.name || 'Photos',
    blockedInIframe: isEmbeddedCrossOriginIframe(),
  };
}

export async function scanAndPickGalleryImages(
  options: GalleryScanOptions = {},
): Promise<GalleryScanResult> {
  if (!isGalleryFolderSupported()) {
    return { status: 'not_supported', files: [] };
  }

  const handle = await loadGalleryHandle();
  if (!handle) {
    return { status: 'not_connected', files: [] };
  }

  try {
    if (typeof handle.queryPermission === 'function') {
      let perm = await handle.queryPermission({ mode: 'read' });
      if (perm !== 'granted' && typeof handle.requestPermission === 'function') {
        perm = await handle.requestPermission({ mode: 'read' });
      }
      if (perm !== 'granted') {
        return { status: 'permission_denied', files: [], folderName: handle.name };
      }
    }
  } catch {
    return { status: 'permission_denied', files: [], folderName: handle.name };
  }

  const collected: Array<{ file: File; searchPath: string }> = [];
  try {
    await collectImagesRecursive(handle, 0, '', collected);
  } catch {
    return { status: 'permission_denied', files: [], folderName: handle.name };
  }

  if (collected.length === 0) {
    return { status: 'empty', files: [], folderName: handle.name };
  }

  collected.sort((a, b) => b.file.lastModified - a.file.lastModified);

  const rawQuery = options.query?.trim().toLowerCase() ?? '';
  const tokens = rawQuery
    .split(/[\s,._-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  let candidates = collected;
  if (tokens.length > 0) {
    const matched = collected.filter((item) =>
      tokens.some((tok) => item.searchPath.includes(tok)),
    );
    if (matched.length > 0) {
      candidates = matched;
    } else if (!options.pickLatest) {
      return { status: 'empty', files: [], folderName: handle.name };
    }
  }

  const requestedCount = typeof options.count === 'number' && Number.isFinite(options.count)
    ? Math.round(options.count)
    : 1;
  const limit = Math.min(MAX_MEDIA_ITEMS, Math.max(1, requestedCount));
  const picked = candidates.slice(0, limit).map((item) => item.file);

  if (picked.length === 0) {
    return { status: 'empty', files: [], folderName: handle.name };
  }

  return {
    status: 'attached',
    files: picked,
    folderName: handle.name,
  };
}
