import { ExternalLink, Search, X } from 'lucide-react';
import { FEEDBACK_FORM_URL } from '../config/constants';

interface HeaderProps {
  query: string;
  onQueryChange: (value: string) => void;
}

export function Header({ query, onQueryChange }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm">
      <div className="h-[3px] w-full bg-gradient-to-r from-[#A6192E] via-[#A6192E] to-[#1B365D]" />
      <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* 平台名称与校竞标识 */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1B365D] text-white shadow-xs ring-1 ring-[#1B365D]/10"
              aria-hidden="true"
            >
              <span className="text-sm font-bold tracking-tight">竞</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
                  华工校竞
                </h1>
                <span className="hidden rounded bg-[#1B365D]/8 px-1.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#1B365D] sm:inline-block">
                  SCUT CompHub
                </span>
              </div>
              <p className="truncate text-[11px] text-slate-500">
                华南理工大学学科竞赛信息雷达
              </p>
            </div>
          </div>

          {/* 赛事投稿/纠错外链按钮 */}
          <a
            href={FEEDBACK_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#A6192E]/30 bg-red-50/50 px-3 py-1.5 text-xs font-medium text-[#A6192E] transition-colors hover:border-[#A6192E] hover:bg-[#A6192E] hover:text-white sm:order-3 sm:px-3.5 sm:py-2 sm:text-sm"
          >
            <span>赛事投稿/纠错</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>

          {/* 关键词搜索框 */}
          <div className="relative w-full sm:order-2 sm:flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="搜索赛事名称、简称、主办单位或专业..."
              aria-label="搜索赛事"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/80 py-2 pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#1B365D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B365D]/15"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="清空搜索词"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
