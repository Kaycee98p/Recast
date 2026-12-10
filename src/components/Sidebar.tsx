import { History, Sparkles, X } from "lucide-react";

export type ActiveView = "repurpose" | "drafts";

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  draftCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function RecastLogo() {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M12 3L20 7.5L12 12L4 7.5L12 3Z"
          fill="#6B87F5"
        />
        <path
          d="M4 12L12 16.5L20 12"
          stroke="#6B87F5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.75"
        />
        <path
          d="M4 16.5L12 21L20 16.5"
          stroke="#6B87F5"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.45"
        />
      </svg>
      <span className="text-lg font-semibold tracking-tight text-white whitespace-nowrap">
        recast
      </span>
    </div>
  );
}

export function Sidebar({
  activeView,
  onSelectView,
  draftCount,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleNav = (view: ActiveView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex flex-col h-full justify-between px-4 py-5 bg-[#0E1016] border-r border-white/[0.07]">
      <div>
        <div className="flex items-center justify-between px-2 mb-7">
          <RecastLogo />
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="md:hidden p-1.5 rounded-lg text-[#8E96A8] hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="space-y-1.5" aria-label="Workspace navigation">
          <button
            type="button"
            onClick={() => handleNav("repurpose")}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeView === "repurpose"
                ? "bg-[#5E7CE6]/[0.15] text-white border border-[#5E7CE6]/30"
                : "text-[#8E96A8] hover:text-white hover:bg-white/[0.04] border border-transparent"
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0 text-[#7B95F5]" />
            <span>Repurpose</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav("drafts")}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
              activeView === "drafts"
                ? "bg-[#5E7CE6]/[0.15] text-white border border-[#5E7CE6]/30"
                : "text-[#8E96A8] hover:text-white hover:bg-white/[0.04] border border-transparent"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <History className="w-4 h-4 shrink-0 text-[#8E96A8]" />
              <span>Recent drafts</span>
            </span>
            {draftCount > 0 && (
              <span className="font-mono-tabular text-xs text-[#7D8596]">
                {draftCount}
              </span>
            )}
          </button>
        </nav>
      </div>

      <div className="pt-5 border-t border-white/[0.07] px-2">
        <p className="text-xs font-medium text-[#D1D5DB]">
          One idea. More impact.
        </p>
        <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">
          Give your best ideas a second life across platforms.
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-[236px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
