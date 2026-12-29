import React, { useState } from 'react';
import {
  LLM_PROVIDER_OPTIONS,
  LlmProvider,
  useLlmStore,
} from '../../store/useLlmStore';

interface LlmConnectPanelProps {
  onCancel?: () => void;
}

export default function LlmConnectPanel({ onCancel }: LlmConnectPanelProps) {
  const provider = useLlmStore((s) => s.provider);
  const apiKey = useLlmStore((s) => s.apiKey);
  const model = useLlmStore((s) => s.model);
  const serverConfigured = useLlmStore((s) => s.serverConfigured);
  const saveConfig = useLlmStore((s) => s.saveConfig);
  const clearConfig = useLlmStore((s) => s.clearConfig);

  const [draftProvider, setDraftProvider] = useState<LlmProvider>(provider);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftModel, setDraftModel] = useState(model);

  const selectedMeta =
    LLM_PROVIDER_OPTIONS.find((p) => p.id === draftProvider) || LLM_PROVIDER_OPTIONS[0];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftKey.trim()) return;
    saveConfig({
      provider: draftProvider,
      apiKey: draftKey,
      model: draftModel,
    });
  };

  return (
    <form
      onSubmit={handleSave}
      className="mx-3.5 my-2.5 p-3.5 rounded-[12px] bg-obsidian/90 space-y-3"
    >
      <div>
        <div className="text-[13px] font-semibold text-ivory">AI provider</div>
        <p className="text-[11px] text-ivory-muted mt-0.5 leading-relaxed">
          {serverConfigured
            ? 'Optional override. Your key stays in this browser and is never saved to our database.'
            : 'No server key is configured. Paste your API key to enable Coach chat — stored only in this browser.'}
        </p>
      </div>

      {/* Provider selector */}
      <div className="grid grid-cols-4 gap-1.5">
        {LLM_PROVIDER_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setDraftProvider(opt.id)}
            className={`py-1.5 rounded-[8px] text-[11px] font-semibold transition cursor-pointer ${
              draftProvider === opt.id
                ? 'bg-accent/20 text-accent-soft'
                : 'bg-surface/80 text-ivory-muted hover:text-ivory hover:bg-surface'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* API Key */}
      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-ivory-muted">API key</label>
        <input
          type="password"
          value={draftKey}
          onChange={(e) => setDraftKey(e.target.value)}
          placeholder={selectedMeta.placeholder}
          autoComplete="off"
          className="w-full bg-panel shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:shadow-[0_0_0_2px_rgba(46,162,223,0.45)] focus:outline-none rounded-[8px] px-2.5 py-2 text-xs font-mono text-ivory placeholder-ivory-faint select-text transition"
        />
      </div>

      {/* Optional model override */}
      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-ivory-muted">
          Model <span className="text-ivory-faint font-normal">(optional)</span>
        </label>
        <input
          type="text"
          value={draftModel}
          onChange={(e) => setDraftModel(e.target.value)}
          placeholder={selectedMeta.defaultModel}
          className="w-full bg-panel shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] focus:shadow-[0_0_0_2px_rgba(46,162,223,0.45)] focus:outline-none rounded-[8px] px-2.5 py-2 text-xs font-mono text-ivory placeholder-ivory-faint select-text transition"
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <div>
          {apiKey && (
            <button
              type="button"
              onClick={() => {
                clearConfig();
                setDraftKey('');
                setDraftModel('');
                onCancel?.();
              }}
              className="text-[11px] text-[#e8a49c] hover:text-ivory cursor-pointer"
            >
              Remove key
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="h-8 px-3 rounded-[8px] bg-surface hover:bg-surface-hover text-[11px] font-medium text-ivory-muted hover:text-ivory cursor-pointer transition"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={!draftKey.trim()}
            className="btn-primary-sheen h-8 px-3.5 rounded-[8px] bg-accent hover:bg-accent-hover text-[11px] font-semibold text-accent-ink cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            Connect
          </button>
        </div>
      </div>
    </form>
  );
}
