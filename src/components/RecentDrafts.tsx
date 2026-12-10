import { useState } from "react";
import { ArrowUpRight, Check, Copy, Trash2 } from "lucide-react";
import { DraftItem, FORMAT_OPTIONS } from "../types";

interface RecentDraftsProps {
  drafts: DraftItem[];
  onLoadDraft: (draft: DraftItem) => void;
  onDeleteDraft: (id: string) => void;
  onClearAll: () => void;
  onStartNew: () => void;
}

function formatTimestamp(ts: number): string {
  const diffMs = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(ts));
}

export function RecentDrafts({
  drafts,
  onLoadDraft,
  onDeleteDraft,
  onClearAll,
  onStartNew,
}: RecentDraftsProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (draft: DraftItem) => {
    try {
      await navigator.clipboard.writeText(draft.result);
      setCopiedId(draft.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === draft.id ? null : prev));
      }, 1800);
    } catch {
      // Fallback ignored if clipboard permission denied
    }
  };

  return (
    <div className="max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="text-xs font-medium tracking-wide text-[#7B95F5] mb-2">
            Saved locally
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Recent drafts
          </h1>
          <p className="mt-1.5 text-sm text-[#8E96A8]">
            Revisit, copy, or refine any post you have repurposed in this browser.
          </p>
        </div>

        {drafts.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs font-medium text-[#8E96A8] hover:text-white px-3 py-2 rounded-lg border border-white/[0.08] hover:border-white/[0.16] transition-colors whitespace-nowrap shrink-0"
          >
            Clear all drafts
          </button>
        )}
      </div>

      {drafts.length === 0 ? (
        <div className="bg-[#12151C] border border-white/[0.08] rounded-2xl p-10 text-center">
          <p className="text-base font-medium text-white">No drafts saved yet</p>
          <p className="mt-1.5 text-sm text-[#8E96A8] max-w-md mx-auto">
            Each repurposed LinkedIn post, X thread, or summary is saved here automatically for quick access.
          </p>
          <button
            type="button"
            onClick={onStartNew}
            className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#5E7CE6] hover:bg-[#6D8AF0] text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            Repurpose something
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {drafts.map((draft) => {
            const formatMeta = FORMAT_OPTIONS.find((f) => f.id === draft.format);
            const isCopied = copiedId === draft.id;

            return (
              <article
                key={draft.id}
                className="bg-[#12151C] border border-white/[0.08] rounded-2xl p-5 transition-colors hover:border-white/[0.14]"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 text-xs text-[#8E96A8]">
                    <span className="font-medium text-white">
                      {formatMeta?.outputLabel ?? draft.format}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {draft.wordCount} words
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestamp(draft.createdAt)}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(draft)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1F2B] hover:bg-[#232938] border border-white/[0.08] text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="text-emerald-400">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#9CA3AF]" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onLoadDraft(draft)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-[#D1D5DB] hover:text-white transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Open</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteDraft(draft.id)}
                      aria-label="Delete draft"
                      className="p-1.5 rounded-lg text-[#6B7280] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#D1D5DB] whitespace-pre-line line-clamp-4">
                  {draft.result}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
