import React, { useEffect, useState } from 'react';
import {
  Download,
  File,
  FileText,
  Film,
  Folder,
  FolderOpen,
  HardDrive,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BridgeLocalFile, BridgeStatus } from '../lib/bridgeClient';
import { bridgeClient } from '../lib/bridgeClient';
import type { FileFolder, SyncedFile } from '../types';

interface FilesViewProps {
  files: SyncedFile[];
  bridgeStatus: BridgeStatus;
  onUploadFile: (input: {
    name: string;
    folder: FileFolder;
    mimeType: string;
    sizeBytes: number;
    dataUrl: string;
    notes?: string;
  }) => Promise<void>;
  onDeleteFile: (id: string) => void;
  onNotify: (msg: string) => void;
}

const FOLDERS: ('All' | FileFolder | 'PC Local')[] = [
  'All',
  'Recents',
  'Images',
  'Videos',
  'Documents',
  'Downloads',
  'PC Local',
];

export const FilesView: React.FC<FilesViewProps> = ({
  files,
  bridgeStatus,
  onUploadFile,
  onDeleteFile,
  onNotify,
}) => {
  const [activeFolder, setActiveFolder] = useState<'All' | FileFolder | 'PC Local'>('All');
  const [search, setSearch] = useState('');
  const [localFiles, setLocalFiles] = useState<BridgeLocalFile[]>([]);
  const [localSubpath, setLocalSubpath] = useState('');

  useEffect(() => {
    const unsub = bridgeClient.subscribe((_status, event) => {
      if (event?.type === 'files_list_result' && Array.isArray(event.entries)) {
        setLocalFiles(event.entries as BridgeLocalFile[]);
        setLocalSubpath(String(event.subpath ?? ''));
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (activeFolder === 'PC Local' && bridgeStatus.connected) {
      bridgeClient.listLocalFiles(localSubpath);
    }
  }, [activeFolder, bridgeStatus.connected, localSubpath]);

  const handleFileInput = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const f = list[0];
    if (f.size > 180 * 1024) {
      onNotify('Cloud File Station previews accept files up to 180 KB. Use Local PC Bridge for large LAN files.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const folder: FileFolder = f.type.startsWith('image/')
        ? 'Images'
        : f.type.startsWith('video/')
          ? 'Videos'
          : f.type.startsWith('text/') || f.name.endsWith('.pdf')
            ? 'Documents'
            : 'Downloads';
      await onUploadFile({
        name: f.name,
        folder,
        mimeType: f.type || 'application/octet-stream',
        sizeBytes: f.size,
        dataUrl: String(reader.result || ''),
        notes: `Uploaded to ${folder}`,
      });
    };
    reader.readAsDataURL(f);
  };

  const filtered = files.filter((f) => {
    const matchFolder = activeFolder === 'All' || activeFolder === 'Recents' || f.folder === activeFolder;
    const matchQ =
      !search.trim() ||
      f.name.toLowerCase().includes(search.toLowerCase()) ||
      f.notes.toLowerCase().includes(search.toLowerCase());
    return matchFolder && matchQ;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold">Files (File Station)</h1>
          <p className="text-xs text-[var(--qc-text-muted)]">
            Access phone storage, synced documents, media, and shared PC folders from one place
          </p>
        </div>

        <label className="qc-gradient inline-flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          <Upload className="h-4 w-4" />
          Upload File to Sync
          <input type="file" className="hidden" onChange={(e) => handleFileInput(e.target.files)} />
        </label>
      </div>

      {/* Category Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FOLDERS.map((folder) => (
            <button
              key={folder}
              type="button"
              onClick={() => setActiveFolder(folder)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                activeFolder === folder
                  ? 'qc-gradient text-white shadow'
                  : 'border border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]'
              }`}
            >
              {folder === 'PC Local' && <HardDrive className="h-3.5 w-3.5" />}
              {folder}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--qc-text-dim)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="w-full rounded-full border border-[var(--qc-border)] bg-[var(--qc-surface-2)] py-2 pl-9 pr-4 text-xs outline-none focus:border-indigo-400"
          />
        </div>
      </div>

      {activeFolder === 'PC Local' ? (
        <div className="qc-card p-5">
          {!bridgeStatus.connected ? (
            <div className="py-10 text-center">
              <HardDrive className="mx-auto mb-3 h-10 w-10 text-[var(--qc-text-dim)]" />
              <div className="font-display text-sm font-bold">Local PC Bridge Not Connected</div>
              <p className="mt-1 text-xs text-[var(--qc-text-muted)]">
                Start <code className="font-mono">pc-bridge</code> on your Windows/macOS/Linux computer to browse real local PC folders directly inside Quantum Connect.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--qc-text-muted)]">
                <span>
                  PC Shared Folder: <code className="font-mono text-[var(--qc-text)]">{bridgeStatus.sharedFolder || '~/'}</code>
                  {localSubpath ? `/${localSubpath}` : ''}
                </span>
                {localSubpath && (
                  <button
                    type="button"
                    onClick={() => {
                      const parts = localSubpath.split('/').filter(Boolean);
                      parts.pop();
                      setLocalSubpath(parts.join('/'));
                    }}
                    className="rounded-full bg-[var(--qc-surface-2)] px-3 py-1 font-semibold hover:text-[var(--qc-text)]"
                  >
                    Up One Level
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {localFiles.map((entry) => (
                  <div
                    key={entry.path}
                    onClick={() => {
                      if (entry.isDir) setLocalSubpath(entry.path);
                    }}
                    className={`flex items-center gap-3 rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-3 ${
                      entry.isDir ? 'cursor-pointer hover:border-indigo-400/60' : ''
                    }`}
                  >
                    {entry.isDir ? (
                      <Folder className="h-5 w-5 shrink-0 text-amber-400" />
                    ) : (
                      <File className="h-5 w-5 shrink-0 text-sky-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold">{entry.name}</div>
                      <div className="text-[10px] text-[var(--qc-text-muted)]">
                        {entry.isDir ? 'Folder' : `${(entry.sizeBytes / 1024).toFixed(1)} KB`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((file) => {
            const isImg = file.mimeType.startsWith('image/');
            const isVideo = file.mimeType.startsWith('video/');
            return (
              <div key={file.id} className="qc-card flex flex-col justify-between overflow-hidden p-4">
                <div>
                  <div className="mb-3 flex h-32 items-center justify-center overflow-hidden rounded-2xl bg-[var(--qc-surface-2)]">
                    {isImg ? (
                      <img src={file.dataUrl} alt={file.name} className="h-full w-full object-contain p-2" />
                    ) : isVideo ? (
                      <Film className="h-10 w-10 text-violet-400" />
                    ) : (
                      <FileText className="h-10 w-10 text-sky-400" />
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {isImg ? (
                      <ImageIcon className="h-4 w-4 shrink-0 text-pink-400" />
                    ) : (
                      <FolderOpen className="h-4 w-4 shrink-0 text-indigo-400" />
                    )}
                    <h3 className="truncate text-sm font-bold">{file.name}</h3>
                  </div>
                  <p className="mt-1 truncate text-xs text-[var(--qc-text-muted)]">
                    {file.notes || `${file.folder} · ${file.deviceName}`}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--qc-border)] pt-3">
                  <span className="text-[11px] text-[var(--qc-text-dim)]">
                    {file.deviceName} · {(file.sizeBytes / 1024).toFixed(1)} KB
                  </span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href={file.dataUrl}
                      download={file.name}
                      className="rounded-lg bg-[var(--qc-surface-2)] p-1.5 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
                      title="Download file"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onDeleteFile(file.id)}
                      className="rounded-lg bg-[var(--qc-surface-2)] p-1.5 text-[var(--qc-text-muted)] hover:text-rose-400"
                      title="Delete file"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="qc-card col-span-full py-12 text-center text-sm text-[var(--qc-text-muted)]">
              No files in this folder yet. Upload a file or capture a Webcam / Mirror snapshot to see it here.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
