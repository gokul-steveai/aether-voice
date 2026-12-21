import { Upload } from 'lucide-react';
import { useState, type ChangeEvent, type DragEvent } from 'react';

import { cn } from '@/lib/utils';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.txt', '.md']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function validateUploadFile(file: File): string | null {
  const dotIdx = file.name.lastIndexOf('.');
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : '';
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return `Unsupported file type "${ext || 'unknown'}". Allowed: PDF, DOCX, TXT, MD.`;
  }
  if (file.size === 0) {
    return 'Selected file is empty.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'File exceeds the 10 MB upload limit.';
  }
  return null;
}

interface DocumentUploadDropzoneProps {
  busy: boolean;
  onUpload: (file: File) => Promise<void>;
  onValidationError?: (message: string) => void;
}

export function DocumentUploadDropzone({
  busy,
  onUpload,
  onValidationError,
}: DocumentUploadDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);

  const processFile = (file: File) => {
    const error = validateUploadFile(file);
    if (error) {
      onValidationError?.(error);
      return;
    }
    void onUpload(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !busy) processFile(file);
  };

  return (
    <label
      onDragOver={e => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-5 py-8 text-center transition',
        isDragOver
          ? 'border-cyan-400 bg-accent'
          : 'border-input bg-card hover:border-cyan-400/70 hover:bg-secondary'
      )}
    >
      <Upload size={24} className="text-cyan-400" />
      <div className="text-[14.5px] font-semibold">
        {busy ? 'Indexing document…' : 'Drop a file here or click to browse'}
      </div>
      <div className="text-xs text-muted-foreground">
        Supports PDF, DOCX, TXT, and Markdown up to 10 MB
      </div>
      <input
        type="file"
        accept=".pdf,.docx,.txt,.md"
        onChange={handleFileChange}
        disabled={busy}
        className="hidden"
      />
    </label>
  );
}
