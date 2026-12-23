import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Link2,
  Pin,
  Plus,
  Share2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { ShareItem } from '../types';

interface ShareHubViewProps {
  items: ShareItem[];
  onAddShareItem: (input: {
    title: string;
    kind: 'text' | 'link' | 'image' | 'file';
    content: string;
    mimeType?: string;
    sizeBytes?: number;
  }) => Promise<void>;
  onTogglePin: (item: ShareItem) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string) => void;
}

export const ShareHubView: React.FC<ShareHubViewProps> = ({
  items,
  onAddShareItem,
  onTogglePin,
  onDelete,
  onNotify,
}) => {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [filter, setFilter] = useState<'all' | ShareItem['kind']>('all');
  const [dragging, setDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = items
    .filter((i) => filter === 'all' || i.kind === filter)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = content.trim();
    if (!text) return;
    const isLink = /^https?:\/\//i.test(text);
    await onAddShareItem({
      title: title.trim() || (isLink ? 'Shared Link' : text.slice(0, 40)),
      kind: isLink ? 'link' : 'text',
      content: text,
      mimeType: isLink ? 'text/uri-list' : 'text/plain',
    });
    setTitle('');
    setContent('');
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const file = fileList[0];
    if (file.size > 140 * 1024) {
      onNotify('For instant cloud Share Hub tray sync, pick files under 140 KB (or use PC Bridge for multi-GB LAN transfers).');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      const isImage = file.type.startsWith('image/');
      await onAddShareItem({
        title: file.name,
        kind: isImage ? 'image' : 'file',
        content: dataUrl,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleCopy = async (item: ShareItem) => {
    try {
      await navigator.clipboard.writeText(item.content);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
      onNotify('Copied to clipboard');
    } catch {
      onNotify('Unable to access system clipboard');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Share Hub</h1>
        <p className="text-xs text-[var(--qc-text-muted)]">
          Drop text, links, images, or files here to pick them up instantly on any paired device
        </p>
      </div>

      {/* Dropzone + Quick Share Composer */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          className={`qc-card flex cursor-pointer flex-col items-center justify-center border-2 border-dashed p-8 text-center transition ${
            dragging ? 'border-indigo-400 bg-[var(--qc-accent-soft)]' : 'border-[var(--qc-border-strong)]'
          }`}
        >
          <input
            type="file"
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />
          <div className="qc-gradient mb-3 flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg">
            <UploadCloud className="h-6 w-6" />
          </div>
          <div className="font-display text-sm font-bold">Drop Files or Photos into Share Hub</div>
          <p className="mt-1 text-xs text-[var(--qc-text-muted)]">
            Click to browse or drag items straight from your desktop or gallery
          </p>
        </label>

        <form onSubmit={handleQuickAdd} className="qc-card flex flex-col gap-3 p-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <Share2 className="h-4 w-4" />
            Quick Drop Text or Link
          </div>
          <input
            type="text"
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (optional)"
            className="rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] px-3.5 py-2 text-sm outline-none focus:border-indigo-400"
          />
          <textarea
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Paste a URL, note, code snippet, or message to sync across your devices..."
            className="h-24 resize-none rounded-xl border border-[var(--qc-border)] bg-[var(--qc-surface-2)] p-3 text-sm outline-none focus:border-indigo-400"
          />
          <button
            type="submit"
            className="qc-gradient inline-flex items-center justify-center gap-2 rounded-full py-2.5 text-xs font-semibold text-white shadow"
          >
            <Plus className="h-4 w-4" />
            Drop into Share Hub
          </button>
        </form>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(['all', 'text', 'link', 'image', 'file'] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize ${
              filter === k
                ? 'qc-gradient text-white shadow'
                : 'border border-[var(--qc-border)] bg-[var(--qc-surface-2)] text-[var(--qc-text-muted)]'
            }`}
          >
            {k}
          </button>
        ))}
      </div>

      {/* Share Tray Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => (
          <div key={item.id} className="qc-card flex flex-col justify-between p-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {item.kind === 'image' ? (
                    <ImageIcon className="h-4 w-4 text-pink-400" />
                  ) : item.kind === 'link' ? (
                    <Link2 className="h-4 w-4 text-sky-400" />
                  ) : (
                    <FileText className="h-4 w-4 text-indigo-400" />
                  )}
                  <h3 className="truncate text-sm font-bold">{item.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => onTogglePin(item)}
                  className={`rounded-lg p-1.5 ${
                    item.pinned ? 'text-amber-400' : 'text-[var(--qc-text-dim)] hover:text-[var(--qc-text)]'
                  }`}
                  title="Pin item"
                >
                  <Pin className="h-4 w-4" />
                </button>
              </div>

              {item.kind === 'image' ? (
                <img
                  src={item.content}
                  alt={item.title}
                  className="mt-3 h-36 w-full rounded-xl object-cover"
                />
              ) : (
                <p className="mt-2.5 line-clamp-4 break-words rounded-xl bg-[var(--qc-surface-2)] p-3 text-xs leading-relaxed text-[var(--qc-text-muted)]">
                  {item.content}
                </p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--qc-border)] pt-3">
              <span className="text-[11px] text-[var(--qc-text-dim)]">
                {item.sourceDeviceName} · {(item.sizeBytes / 1024).toFixed(1)} KB
              </span>
              <div className="flex items-center gap-1.5">
                {item.kind === 'image' || item.kind === 'file' ? (
                  <a
                    href={item.content}
                    download={item.title}
                    className="rounded-lg bg-[var(--qc-surface-2)] p-1.5 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
                    title="Download"
                  >
                    <Download className="h-4 w-4" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="rounded-lg bg-[var(--qc-surface-2)] p-1.5 text-[var(--qc-text-muted)] hover:text-[var(--qc-text)]"
                    title="Copy"
                  >
                    {copiedId === item.id ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  className="rounded-lg bg-[var(--qc-surface-2)] p-1.5 text-[var(--qc-text-muted)] hover:text-rose-400"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
