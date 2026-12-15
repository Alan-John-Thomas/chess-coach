import React, { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { gameApi } from '../../api/gameApi';
import { GameUploadResponse } from '../../types';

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
      setError(`File is ${(file.size / 1024).toFixed(1)} KB. Maximum allowed is 1 MB (upload a single-game .pgn file).`);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-panel border border-white/15 rounded-2xl p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div>
            <h2 className="text-base font-bold text-white">Upload PGN Game</h2>
            <p className="text-xs text-white/50 mt-0.5">
              Import a standard `.pgn` file from Lichess or Chess.com
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="text-white/50 hover:text-white text-sm px-2 py-1 rounded cursor-pointer disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-4 border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition ${
            isDragging
              ? 'border-blue-400 bg-blue-500/10'
              : 'border-white/15 bg-surface/40 hover:border-white/30 hover:bg-surface/60'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pgn,.txt"
            className="hidden"
            onChange={(e) => handleFilePicked(e.target.files?.[0])}
          />

          <div className="text-3xl mb-2">♟️</div>
          {selectedFile ? (
            <div className="space-y-1">
              <div className="text-sm font-semibold text-emerald-300 truncate">
                {selectedFile.name}
              </div>
              <div className="text-xs text-white/45 font-mono">
                {(selectedFile.size / 1024).toFixed(1)} KB • Ready to import
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              <div className="text-sm font-medium text-white/85">
                Drop your PGN file here, or click to browse
              </div>
              <div className="text-xs text-white/40">Max file size 1 MB</div>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-3 rounded-lg bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading}
            className="px-4 py-2 rounded-xl bg-surface hover:bg-surface-hover border border-white/10 text-xs font-medium text-white/75 cursor-pointer disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={!selectedFile || isUploading}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isUploading ? 'Parsing PGN...' : 'Import Game'}
          </button>
        </div>
      </div>
    </div>
  );
}
