import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Loader2,
  Menu,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { RecentDrafts } from "./components/RecentDrafts";
import { ActiveView, Sidebar } from "./components/Sidebar";
import { DraftItem, FORMAT_OPTIONS, OutputFormat } from "./types";

const DRAFTS_STORAGE_KEY = "recast_recent_drafts_v1";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function loadSavedDrafts(): DraftItem[] {
  try {
    const raw = localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy inside sandboxed iframes
    }
  }
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>("repurpose");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [sourceContent, setSourceContent] = useState("");
  const [selectedFormat, setSelectedFormat] = useState<OutputFormat>("linkedin");

  const [result, setResult] = useState("");
  const [resultFormat, setResultFormat] = useState<OutputFormat>("linkedin");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [drafts, setDrafts] = useState<DraftItem[]>(() => loadSavedDrafts());
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // Ignore storage quota errors
    }
  }, [drafts]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const inputWords = useMemo(() => countWords(sourceContent), [sourceContent]);
  const outputWords = useMemo(() => countWords(result), [result]);

  const threadBlocks = useMemo(() => {
    if (resultFormat !== "x_thread" || !result.trim()) return [];
    return result
      .split(/\n{2,}/)
      .map((block) => block.trim())
      .filter(Boolean);
  }, [result, resultFormat]);

  const activeFormatMeta = useMemo(
    () =>
      FORMAT_OPTIONS.find(
        (opt) => opt.id === (result ? resultFormat : selectedFormat)
      ) ?? FORMAT_OPTIONS[0],
    [result, resultFormat, selectedFormat]
  );

  const handleRepurpose = async () => {
    const trimmed = sourceContent.trim();
    if (!trimmed || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setCopied(false);

    try {
      const res = await fetch("/api/repurpose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: trimmed,
          format: selectedFormat,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        result?: string;
        format?: OutputFormat;
        error?: string;
      };

      if (!res.ok || !data.result) {
        throw new Error(
          data.error || "Could not repurpose content. Please try again."
        );
      }

      const generated = data.result;
      const finalFormat = data.format ?? selectedFormat;

      setResult(generated);
      setResultFormat(finalFormat);

      const newDraft: DraftItem = {
        id:
          typeof crypto !== "undefined" && crypto.randomUUID
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sourceContent: trimmed,
        format: finalFormat,
        result: generated,
        wordCount: countWords(generated),
        createdAt: Date.now(),
      };
      setDrafts((prev) => [newDraft, ...prev].slice(0, 25));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not repurpose content right now."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyResult = async () => {
    if (!result) return;
    const ok = await copyTextToClipboard(result);
    if (!ok) return;

    setCopied(true);
    if (copyTimerRef.current) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  const handleClearWorkspace = () => {
    setSourceContent("");
    setResult("");
    setError(null);
    setCopied(false);
  };

  const handleLoadDraft = (draft: DraftItem) => {
    setSourceContent(draft.sourceContent);
    setSelectedFormat(draft.format);
    setResult(draft.result);
    setResultFormat(draft.format);
    setError(null);
    setCopied(false);
    setActiveView("repurpose");
  };

  const handleDeleteDraft = (id: string) => {
    setDrafts((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearAllDrafts = () => {
    setDrafts([]);
  };

  return (
    <div className="min-h-screen bg-[#0B0D12] text-[#F3F4F6] flex">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        draftCount={drafts.length}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="h-14 border-b border-white/[0.07] px-5 sm:px-8 lg:px-12 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="md:hidden p-1.5 -ml-1.5 rounded-lg text-[#8E96A8] hover:text-white hover:bg-white/[0.06] transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-xs text-[#8E96A8] whitespace-nowrap truncate"
            >
              <span>Workspace</span>
              <span aria-hidden="true" className="text-[#4B5563]">
                /
              </span>
              <span className="text-[#E5E7EB] font-medium">
                {activeView === "repurpose" ? "Repurpose" : "Recent drafts"}
              </span>
            </nav>
          </div>

          {activeView === "repurpose" && (sourceContent || result) && (
            <button
              type="button"
              onClick={handleClearWorkspace}
              className="text-xs font-medium text-[#8E96A8] hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Reset workspace
            </button>
          )}
        </header>

        {/* Main canvas */}
        <main className="flex-1 px-5 sm:px-8 lg:px-12 py-8 lg:py-10 flex flex-col justify-between max-w-[1280px] w-full mx-auto">
          {activeView === "drafts" ? (
            <RecentDrafts
              drafts={drafts}
              onLoadDraft={handleLoadDraft}
              onDeleteDraft={handleDeleteDraft}
              onClearAll={handleClearAllDrafts}
              onStartNew={() => setActiveView("repurpose")}
            />
          ) : (
            <div>
              {/* Hero header */}
              <div className="mb-8">
                <p className="text-xs font-medium tracking-wide text-[#7B95F5] mb-2">
                  Your content, reimagined
                </p>
                <h1 className="text-3xl sm:text-[36px] font-semibold tracking-tight text-white leading-[1.15] text-balance">
                  Good ideas deserve more airtime.
                </h1>
                <p className="mt-2 text-sm sm:text-[15px] text-[#8E96A8]">
                  Turn one piece of content into your next great post.
                </p>
              </div>

              {/* Dual-panel workspace */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left panel: Input & Format */}
                <section
                  aria-label="Source content and format"
                  className="lg:col-span-6 bg-[#12151C] border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-4 mb-1.5">
                      <h2 className="text-sm font-semibold text-white">
                        01. Your content
                      </h2>
                      <div className="flex items-center gap-3 text-xs text-[#7D8596]">
                        <span className="font-mono-tabular">
                          {inputWords} {inputWords === 1 ? "word" : "words"}
                        </span>
                        {sourceContent.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSourceContent("")}
                            className="text-[#8E96A8] hover:text-white transition-colors whitespace-nowrap"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[#8E96A8] mb-4">
                      Start with a blog, notes, a transcript — anything.
                    </p>

                    <label htmlFor="source-content" className="sr-only">
                      Paste your content
                    </label>
                    <textarea
                      id="source-content"
                      value={sourceContent}
                      onChange={(e) => setSourceContent(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                          e.preventDefault();
                          handleRepurpose();
                        }
                      }}
                      placeholder="Paste an article, rough notes, transcript, or idea..."
                      rows={9}
                      className="w-full min-h-[240px] bg-[#0A0C10] border border-white/[0.08] rounded-xl p-4 text-[15px] leading-[1.65] text-[#E5E7EB] placeholder:text-[#525A6B] focus:outline-none focus:border-[#5E7CE6]/75 focus:ring-1 focus:ring-[#5E7CE6]/40 transition-colors resize-y"
                    />

                    <p className="mt-2.5 text-xs text-[#6B7280]">
                      Blog posts, messy notes, big ideas. All welcome.
                    </p>
                  </div>

                  <div>
                    <h2 className="text-sm font-semibold text-white mb-3">
                      02. Choose your format
                    </h2>

                    <div
                      role="radiogroup"
                      aria-label="Output format"
                      className="grid grid-cols-3 gap-3 mb-5"
                    >
                      {FORMAT_OPTIONS.map((option) => {
                        const isSelected = selectedFormat === option.id;
                        return (
                          <button
                            key={option.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => setSelectedFormat(option.id)}
                            className={`text-left rounded-xl px-3.5 py-3 border transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#5E7CE6] ${
                              isSelected
                                ? "bg-[#5E7CE6]/[0.14] border-[#5E7CE6]/80 text-white"
                                : "bg-[#0D1016] border-white/[0.08] text-[#9CA3AF] hover:border-white/[0.16] hover:text-white"
                            }`}
                          >
                            <div className="text-sm font-semibold leading-tight whitespace-nowrap truncate">
                              {option.title}
                            </div>
                            <div
                              className={`mt-1 text-xs whitespace-nowrap truncate ${
                                isSelected
                                  ? "text-[#B4C3FA]"
                                  : "text-[#6E7788]"
                              }`}
                            >
                              {option.subtitle}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={handleRepurpose}
                      disabled={!sourceContent.trim() || isGenerating}
                      className="w-full py-3.5 px-5 rounded-xl bg-[#5E7CE6] hover:bg-[#6D8AF0] active:bg-[#5370D8] text-white text-sm font-semibold transition-colors duration-150 flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
                    >
                      {isGenerating ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Writing {activeFormatMeta.outputLabel.toLowerCase()}...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Repurpose content</span>
                        </>
                      )}
                    </button>
                  </div>
                </section>

                {/* Right panel: Result */}
                <section
                  aria-label="Generated result"
                  className="lg:col-span-6 bg-[#12151C] border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between min-h-[520px]"
                >
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.07]">
                      <h2 className="text-sm font-semibold text-white">
                        Your new perspective
                      </h2>

                      <div className="flex items-center gap-2 text-xs whitespace-nowrap">
                        <span className="text-[#D1D5DB] font-medium">
                          {activeFormatMeta.outputLabel}
                        </span>
                        <span aria-hidden="true" className="text-[#4B5563]">
                          ·
                        </span>
                        {isGenerating ? (
                          <span className="text-[#7B95F5]">Writing</span>
                        ) : result ? (
                          <span className="text-emerald-400">Ready to share</span>
                        ) : (
                          <span className="text-[#6B7280]">Waiting for input</span>
                        )}
                      </div>
                    </div>

                    <div className="flex-1 py-5 flex flex-col">
                      {error ? (
                        <div className="my-auto rounded-xl bg-rose-500/[0.08] border border-rose-500/25 p-5">
                          <div className="flex items-start gap-3">
                            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                            <div>
                              <p className="text-sm font-medium text-rose-200">
                                {error}
                              </p>
                              <button
                                type="button"
                                onClick={handleRepurpose}
                                disabled={!sourceContent.trim()}
                                className="mt-3 text-xs font-medium text-white bg-white/[0.08] hover:bg-white/[0.14] px-3 py-1.5 rounded-lg transition-colors"
                              >
                                Try again
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : isGenerating ? (
                        <div className="space-y-4 py-2" aria-busy="true">
                          <div className="h-4 w-3/4 rounded bg-white/[0.06] animate-pulse" />
                          <div className="space-y-2.5">
                            <div className="h-3.5 w-full rounded bg-white/[0.05] animate-pulse" />
                            <div className="h-3.5 w-11/12 rounded bg-white/[0.05] animate-pulse" />
                          </div>
                          <div className="space-y-2.5 pt-2">
                            <div className="h-3.5 w-full rounded bg-white/[0.05] animate-pulse" />
                            <div className="h-3.5 w-5/6 rounded bg-white/[0.05] animate-pulse" />
                            <div className="h-3.5 w-2/3 rounded bg-white/[0.05] animate-pulse" />
                          </div>
                          <div className="space-y-2.5 pt-2">
                            <div className="h-3.5 w-4/5 rounded bg-white/[0.04] animate-pulse" />
                            <div className="h-3.5 w-1/2 rounded bg-white/[0.04] animate-pulse" />
                          </div>
                        </div>
                      ) : result ? (
                        resultFormat === "x_thread" && threadBlocks.length > 1 ? (
                          <div className="divide-y divide-white/[0.07]">
                            {threadBlocks.map((post, idx) => (
                              <div
                                key={`${idx}-${post.slice(0, 16)}`}
                                className="py-3.5 first:pt-0 last:pb-0"
                              >
                                <p className="text-[15px] leading-[1.65] text-[#E5E7EB] whitespace-pre-wrap">
                                  {post}
                                </p>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-[15px] leading-[1.7] text-[#E5E7EB] whitespace-pre-wrap">
                            {result}
                          </div>
                        )
                      ) : (
                        <div className="my-auto text-center px-4 py-10">
                          <p className="text-sm font-medium text-[#D1D5DB]">
                            Nothing written yet
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-[#6E7788] max-w-xs mx-auto">
                            Paste your notes or article on the left, pick a format, and hit{" "}
                            <span className="text-[#9CA3AF]">Repurpose content</span>.
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Output footer */}
                  <div className="pt-4 border-t border-white/[0.07] flex items-center justify-between gap-4">
                    <div className="font-mono-tabular text-xs text-[#7D8596] whitespace-nowrap truncate">
                      {result ? (
                        resultFormat === "x_thread" && threadBlocks.length > 0 ? (
                          <span>
                            X thread · {threadBlocks.length}{" "}
                            {threadBlocks.length === 1 ? "post" : "posts"} ·{" "}
                            {outputWords} words
                          </span>
                        ) : (
                          <span>
                            {activeFormatMeta.title} · {outputWords}{" "}
                            {outputWords === 1 ? "word" : "words"}
                          </span>
                        )
                      ) : (
                        <span>{activeFormatMeta.outputLabel}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {result && !isGenerating && (
                        <button
                          type="button"
                          onClick={handleRepurpose}
                          aria-label="Regenerate result"
                          title="Generate another variation"
                          className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium text-[#9CA3AF] hover:text-white hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Retry</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleCopyResult}
                        disabled={!result || isGenerating}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium border transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-35 disabled:cursor-not-allowed ${
                          copied
                            ? "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
                            : "bg-[#1A1F2B] hover:bg-[#232938] border-white/[0.1] text-white"
                        }`}
                      >
                        {copied ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-[#9CA3AF]" />
                            <span>Copy result</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* Minimalist footer */}
          <footer className="pt-10 mt-8 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-4 text-xs text-[#6B7280]">
            <span>A fresh format. Still your voice.</span>
            <span>Made for your next big idea.</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
