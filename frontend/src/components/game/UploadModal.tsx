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
      <div className="w-full max-w-md bg-panel rounded-[14px] p-5 shadow-[0_18px_48px_rgba(0,0,0,0.6)]">
        <div className="flex items-start justify-between pb-3">
          <div>
            <h2 className="text-[15px] font-semibold text-ivory">Import PGN</h2>
            <p className="text-[12px] text-ivory-muted mt-0.5">
              Single-game .pgn file from Lichess or Chess.com (max 1 MB)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="btn-ghost p-1.5 cursor-pointer disabled:opacity-40"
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
          className={`mt-2 border border-dashed rounded-[10px] p-8 text-center cursor-pointer transition ${
            isDragging
              ? 'border-accent bg-accent/12'
              : 'border-white/15 bg-obsidian/70 hover:border-white/30'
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
              <div className="text-sm font-semibold text-accent-soft truncate">
                {selectedFile.name}
              </div>
              <div className="text-[12px] text-ivory-faint tabular-nums">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </div>
            </div>
          ) : (
            <div className="text-[12px] text-ivory-muted">
              Drop a PGN file here, or click to browse
            </div>
          )}
        </div>

        {error && (
          <div className="mt-3 rounded-[8px] bg-[#362825] px-3 py-2 text-[12px] text-[#e8a49c]">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="h-8 px-3.5 rounded-[8px] bg-surface hover:bg-surface-hover text-[12px] font-medium text-ivory-muted hover:text-ivory cursor-pointer disabled:opacity-40 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="btn-primary-sheen h-8 px-4 rounded-[8px] bg-accent hover:bg-accent-hover text-[12px] font-semibold text-accent-ink transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isUploading ? 'Importing…' : 'Import'}
          </button>
        </div>
      </div>
    </div>
  );
}
