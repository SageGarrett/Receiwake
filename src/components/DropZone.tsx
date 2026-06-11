"use client";

import { useRef, useState, useCallback } from "react";

interface Props {
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  label: string;
  sublabel?: string;
  files?: File[];
  onRemove?: (index: number) => void;
}

export default function DropZone({
  onFiles,
  accept,
  multiple = false,
  label,
  sublabel,
  files = [],
  onRemove,
}: Props) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const dropped = Array.from(e.dataTransfer.files);
      if (dropped.length) onFiles(dropped);
    },
    [onFiles]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length) onFiles(selected);
    e.target.value = "";
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-2">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`
          relative border-2 border-dashed rounded-xl px-6 py-8 text-center cursor-pointer
          transition-all duration-200
          ${
            dragging
              ? "border-accent bg-accent/5 scale-[1.01]"
              : "border-mist hover:border-accent/50 hover:bg-accent/3"
          }
        `}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={handleChange}
        />
        <div className="flex flex-col items-center gap-2 pointer-events-none">
          <UploadIcon />
          <p className="font-medium text-ink/80">{label}</p>
          {sublabel && (
            <p className="text-xs text-ink/40">{sublabel}</p>
          )}
        </div>
      </div>

      {files.length > 0 && (
        <ul className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {files.map((f, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-2 bg-white border border-mist rounded-lg px-3 py-2 text-sm"
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileIcon name={f.name} />
                <span className="truncate text-ink/80 font-medium">{f.name}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-ink/40 text-xs font-mono">
                  {formatSize(f.size)}
                </span>
                {onRemove && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemove(i);
                    }}
                    className="text-ink/30 hover:text-danger transition-colors"
                  >
                    ×
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-accent/60">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  );
}

function FileIcon({ name }: { name: string }) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const colorMap: Record<string, string> = {
    pdf: "text-red-400",
    jpg: "text-blue-400",
    jpeg: "text-blue-400",
    png: "text-green-400",
    heic: "text-purple-400",
    heif: "text-purple-400",
    xlsx: "text-emerald-500",
  };
  return (
    <span className={`text-xs font-mono font-bold uppercase ${colorMap[ext] ?? "text-ink/40"}`}>
      {ext}
    </span>
  );
}
