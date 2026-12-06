import { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal } from 'lucide-react';
import {
  ALL_STATUSES,
  CAMPUS_OPTIONS,
  CATEGORY_OPTIONS,
  DEFAULT_STATUS_FILTER,
  LEVEL_OPTIONS,
  STATUS_META,
} from '../config/constants';
import type {
  Campus,
  Category,
  CompetitionStatus,
  FilterState,
  ScutLevel,
} from '../types/competition';

interface FilterBarProps {
  filters: FilterState;
  statusCounts: Record<CompetitionStatus, number>;
  totalMatched: number;
  totalAll: number;
  onChangeFilters: (next: FilterState) => void;
  onReset: () => void;
}

function sameStatusSet(a: CompetitionStatus[], b: CompetitionStatus[]): boolean {
  if (a.length !== b.length) return false;
  return b.every((s) => a.includes(s));
}

function toggleItem<T extends string>(list: T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((x) => x !== item)
    : [...list, item];
}

export function FilterBar({
  filters,
  statusCounts,
  totalMatched,
  totalAll,
  onChangeFilters,
  onReset,
}: FilterBarProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  const isOpenPreset = sameStatusSet(filters.statuses, DEFAULT_STATUS_FILTER);
  const isAllPreset = sameStatusSet(filters.statuses, ALL_STATUSES);
  const isClosedPreset = sameStatusSet(filters.statuses, ['closed']);

  const extraFilterCount =
    filters.levels.length +
    filters.categories.length +
    filters.campuses.length;

  const isDefaultState =
    filters.query.trim() === '' &&
    isOpenPreset &&
    extraFilterCount === 0;

  const handleStatusToggle = (status: CompetitionStatus) => {
    const next = toggleItem(filters.statuses, status);
    onChangeFilters({
      ...filters,
      statuses: next.length > 0 ? next : [...ALL_STATUSES],
    });
  };

  return (
    <section
      aria-label="多维筛选区"
      className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs sm:p-4"
    >
      {/* 顶部：快捷状态切换 + 匹配计数与重置 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-500">
            快捷视图
          </span>
          <button
            type="button"
            onClick={() =>
              onChangeFilters({
                ...filters,
                statuses: [...DEFAULT_STATUS_FILTER],
              })
            }
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              isOpenPreset
                ? 'bg-[#1B365D] text-white shadow-2xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            可报名（报名中+即将截止）
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeFilters({ ...filters, statuses: [...ALL_STATUSES] })
            }
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              isAllPreset
                ? 'bg-[#1B365D] text-white shadow-2xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            全部
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeFilters({ ...filters, statuses: ['closed'] })
            }
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              isClosedPreset
                ? 'bg-[#1B365D] text-white shadow-2xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
            }`}
          >
            已截止
          </button>
        </div>

        <div className="flex items-center gap-2.5 text-xs">
          <span className="tabular-nums text-slate-500">
            显示 <strong className="font-semibold text-slate-900">{totalMatched}</strong> / {totalAll} 项
          </span>
          <button
            type="button"
            onClick={onReset}
            disabled={isDefaultState}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
              isDefaultState
                ? 'cursor-not-allowed border-slate-200 text-slate-300'
                : 'border-slate-300 text-slate-700 hover:border-[#A6192E]/40 hover:bg-red-50/40 hover:text-[#A6192E]'
            }`}
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            <span>重置筛选</span>
          </button>
        </div>
      </div>

      {/* 状态复选行 */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="w-14 shrink-0 text-xs font-medium text-slate-500">
          报名状态
        </span>
        {ALL_STATUSES.map((status) => {
          const active = filters.statuses.includes(status);
          const count = statusCounts[status];
          const isUrgent = status === 'urgent';
          return (
            <button
              key={status}
              type="button"
              aria-pressed={active}
              onClick={() => handleStatusToggle(status)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? isUrgent
                    ? 'border-[#A6192E] bg-[#A6192E]/10 text-[#A6192E]'
                    : 'border-[#1B365D] bg-[#1B365D]/10 text-[#1B365D]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>{STATUS_META[status].shortLabel}</span>
              <span
                className={`tabular-nums rounded px-1 py-0 text-[11px] ${
                  active
                    ? isUrgent
                      ? 'bg-[#A6192E]/15 text-[#A6192E]'
                      : 'bg-[#1B365D]/15 text-[#1B365D]'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}

        {/* 移动端折叠按钮 */}
        <button
          type="button"
          onClick={() => setMobileExpanded((prev) => !prev)}
          className="ml-auto inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 md:hidden"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            更多筛选{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
          </span>
          {mobileExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* 多维细筛：级别 / 学科大类 / 面向校区 */}
      <div
        className={`mt-2.5 space-y-2.5 border-t border-slate-100 pt-2.5 ${
          mobileExpanded ? 'block' : 'hidden md:block'
        }`}
      >
        {/* 赛事级别 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-14 shrink-0 text-xs font-medium text-slate-500">
            赛事级别
          </span>
          {LEVEL_OPTIONS.map((level: ScutLevel) => {
            const active = filters.levels.includes(level);
            return (
              <button
                key={level}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    levels: toggleItem(filters.levels, level),
                  })
                }
                className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? 'border-[#1B365D] bg-[#1B365D] font-medium text-white'
                    : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                {level}
              </button>
            );
          })}
        </div>

        {/* 面向校区 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-14 shrink-0 text-xs font-medium text-slate-500">
            面向校区
          </span>
          {CAMPUS_OPTIONS.map((campus: Campus) => {
            const active = filters.campuses.includes(campus);
            return (
              <button
                key={campus}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onChangeFilters({
                    ...filters,
                    campuses: toggleItem(filters.campuses, campus),
                  })
                }
                className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                  active
                    ? 'border-[#1B365D] bg-[#1B365D] font-medium text-white'
                    : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                }`}
              >
                {campus}
              </button>
            );
          })}
        </div>

        {/* 学科大类 */}
        <div className="flex flex-wrap items-start gap-1.5">
          <span className="w-14 shrink-0 pt-1 text-xs font-medium text-slate-500">
            学科大类
          </span>
          <div className="flex flex-1 flex-wrap gap-1.5 min-w-0">
            {CATEGORY_OPTIONS.map((category: Category) => {
              const active = filters.categories.includes(category);
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChangeFilters({
                      ...filters,
                      categories: toggleItem(filters.categories, category),
                    })
                  }
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? 'border-[#1B365D] bg-[#1B365D] font-medium text-white'
                      : 'border-slate-200 bg-slate-50/70 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
