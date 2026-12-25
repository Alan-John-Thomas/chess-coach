import React, { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { gameApi } from '../../api/gameApi';
import { GameUploadResponse } from '../../types';
import { IconClose, IconUpload } from '../ui/Icons';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: (uploaded: GameUploadResponse) => void;
}

export default function UploadModal({
  isOpen,
  onClose,
  onUploadSuccess,
}: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    const maxBytes = 1024 * 1024;
    if (file.size > maxBytes) {
      setError(
        `File is ${(file.size / 1024).toFixed(1)} KB. Maximum allowed is 1 MB (single-game PGN).`
      );
      setSelectedFile(null);
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFilePicked(e.dataTransfer.files?.[0]);
  };

  const handleUpload = async () => {
    if (!selectedFile || isUploading) return;
    setIsUploading(true);
    setError(null);

    try {
      const response = await gameApi.uploadGame(selectedFile);
      setSelectedFile(null);
      onUploadSuccess(response);
      onClose();
    } catch (err: unknown) {
      const message = isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to upload PGN file';
      setError(message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (isUploading) return;
    setSelectedFile(null);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md bg-panel border border-line-strong rounded-md p-5 shadow-2xl">
        <div className="flex items-start justify-between pb-3 border-b border-line">
          <div>
            <h2 className="text-sm font-semibold text-ivory">Import PGN</h2>
            <p className="text-xs text-ivory-faint mt-0.5">
              Single-game .pgn file from Lichess or Chess.com (max 1 MB)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="text-ivory-faint hover:text-ivory p-1 cursor-pointer disabled:opacity-40"
            title="Close"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-4 border border-dashed rounded p-8 text-center cursor-pointer transition ${
            isDragging
              ? 'border-accent bg-accent/10'
              : 'border-line-strong bg-obsidian/60 hover:border-ivory-muted'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pgn,.txt"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
          />

          <IconUpload className="w-6 h-6 mx-auto text-ivory-faint mb-2.5" />
          {selectedFile ? (
            <div className="space-y-1">
              <div className="text-sm font-medium text-accent-soft truncate">
                {selectedFile.name}
              </div>
              <div className="text-xs text-ivory-faint font-mono tabular-nums">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          ) : (
            <div className="text-xs text-ivory-muted">
              Drop a PGN file here, or click to browse
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 border-l-2 border-peach bg-peach/10 px-3 py-2 text-xs text-peach-soft">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="h-8 px-3 rounded border border-line hover:border-line-strong text-xs text-ivory-muted hover:text-ivory cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="h-8 px-3.5 rounded-md bg-accent hover:bg-accent-hover text-xs font-semibold text-accent-ink transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isUploading ? 'Importing…' : 'Import'}
          </button>
        </div>
      </div>
    </div>
  );
}
