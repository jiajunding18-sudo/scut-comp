import { useState } from 'react';
import {
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  MapPin,
  Users,
} from 'lucide-react';
import { STATUS_META } from '../config/constants';
import type { CompetitionItem } from '../types/competition';
import {
  formatCountdown,
  formatDateTime,
  getDaysEarlier,
} from '../utils/date';
import { downloadCompetitionIcs } from '../utils/ics';

interface CompetitionCardProps {
  item: CompetitionItem;
  onSelect: (item: CompetitionItem) => void;
}

export function CompetitionCard({ item, onSelect }: CompetitionCardProps) {
  const [downloaded, setDownloaded] = useState(false);

  const isUrgent = item.status === 'urgent';
  const isClosed = item.status === 'closed';
  const isUpcoming = item.status === 'upcoming';

  const teamSizeLabel =
    item.team_rule.min_size === item.team_rule.max_size
      ? `${item.team_rule.min_size}人`
      : `${item.team_rule.min_size}-${item.team_rule.max_size}人`;

  const daysEarlier = getDaysEarlier(
    item.deadlines.school_signup,
    item.deadlines.official_signup,
  );

  const handleCalendarClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const ok = downloadCompetitionIcs(item);
    if (ok) {
      setDownloaded(true);
      window.setTimeout(() => setDownloaded(false), 1800);
    }
  };

  const accentBorder = isUrgent
    ? 'border-l-4 border-l-[#A6192E]'
    : item.status === 'open'
      ? 'border-l-4 border-l-[#1B365D]'
      : isUpcoming
        ? 'border-l-4 border-l-amber-500'
        : 'border-l-4 border-l-slate-300';

  const statusBadgeClass = isUrgent
    ? 'border-[#A6192E] bg-[#A6192E] text-white'
    : item.status === 'open'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
      : isUpcoming
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-slate-200 bg-slate-100 text-slate-500';

  return (
    <article
      tabIndex={0}
      role="button"
      aria-label={`查看 ${item.short_name} 赛事详情`}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      className={`group flex cursor-pointer flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all hover:border-slate-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#1B365D]/30 sm:p-5 ${accentBorder} ${
        isClosed ? 'opacity-80' : ''
      }`}
    >
      {/* 顶部徽章栏 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums ${statusBadgeClass}`}
          >
            <span>{STATUS_META[item.status].shortLabel}</span>
            {!isUpcoming && !isClosed && (
              <span>· {formatCountdown(item.remainingMs)}</span>
            )}
          </span>

          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
            {item.scut_level}
          </span>

          {item.scut_tier && (
            <span className="rounded-md border border-[#1B365D]/20 bg-[#1B365D]/8 px-2 py-0.5 text-xs font-semibold text-[#1B365D]">
              {item.scut_tier}
            </span>
          )}
        </div>

        <span
          className={`inline-flex items-center gap-1 text-[11px] ${
            item.meta.is_verified ? 'text-slate-500' : 'text-amber-700'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{item.meta.is_verified ? '已核验' : '待核验'}</span>
        </span>
      </div>

      {/* 标题与简称 */}
      <div className="mt-3">
        <h2 className="text-base font-bold tracking-tight text-slate-900 group-hover:text-[#1B365D] sm:text-lg">
          {item.short_name}
        </h2>
        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-500 sm:text-sm">
          {item.title}
        </p>
      </div>

      {/* 主办方 / 校区 / 组队信息 */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>{item.organizer}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>{item.campuses.join(' / ')}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>
            {teamSizeLabel} ·{' '}
            {item.team_rule.cross_major_allowed ? '可跨专业' : '限专业'}
          </span>
        </span>
      </div>

      {/* 截止时间对比区块 */}
      <div
        className={`mt-3.5 rounded-lg border p-3 ${
          isUrgent
            ? 'border-red-200 bg-red-50/55'
            : 'border-slate-200/80 bg-slate-50/80'
        }`}
      >
        {isUpcoming ? (
          <div className="flex items-center gap-2 text-xs text-amber-800">
            <Clock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>校内与官方报名时间暂未公布，请关注后续通知</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  {item.effectiveDeadlineSource === 'school_signup'
                    ? '校内报名截止'
                    : '官方报名截止'}
                </span>
                <span
                  className={`font-semibold tabular-nums ${
                    isUrgent
                      ? 'text-[#A6192E]'
                      : isClosed
                        ? 'text-slate-400'
                        : 'text-[#1B365D]'
                  }`}
                >
                  {formatCountdown(item.remainingMs)}
                </span>
              </div>
              <div
                className={`mt-0.5 text-sm font-semibold tabular-nums ${
                  isUrgent
                    ? 'text-[#A6192E]'
                    : isClosed
                      ? 'text-slate-500'
                      : 'text-slate-900'
                }`}
              >
                {formatDateTime(item.effectiveDeadline)}
              </div>
            </div>

            <div className="border-t border-slate-200/70 pt-2 sm:border-t-0 sm:border-l sm:pl-3 sm:pt-0">
              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500">
                <span>官方报名截止</span>
                {daysEarlier !== null && (
                  <span className="rounded bg-amber-100/90 px-1.5 py-0 text-[10px] font-medium text-amber-900 tabular-nums">
                    校内提前 {daysEarlier} 天
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-sm font-medium text-slate-700 tabular-nums">
                {item.deadlines.official_signup
                  ? formatDateTime(item.deadlines.official_signup)
                  : '仅校内选拔 / 未另设'}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 权益与学科标签 */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.benefit_tags.map((tag) => (
          <span
            key={tag}
            className="rounded bg-[#1B365D]/6 px-2 py-0.5 text-[11px] font-medium text-[#1B365D]"
          >
            {tag}
          </span>
        ))}
        {item.category.map((cat) => (
          <span
            key={cat}
            className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600"
          >
            {cat}
          </span>
        ))}
      </div>

      {/* 底部操作栏 */}
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-[#1B365D]">
          <span>查看详情与时间轴</span>
          <ChevronRight
            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>

        <button
          type="button"
          disabled={!item.effectiveDeadline}
          onClick={handleCalendarClick}
          title={
            item.effectiveDeadline
              ? '导出 .ics 日历文件（含提前 3 天提醒）'
              : '报名时间待定，暂不可加入日历'
          }
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            !item.effectiveDeadline
              ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400'
              : downloaded
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-white text-slate-700 hover:border-[#1B365D]/40 hover:bg-[#1B365D]/5 hover:text-[#1B365D]'
          }`}
        >
          {downloaded ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>已导出 .ics</span>
            </>
          ) : (
            <>
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>加入日历 (.ics)</span>
            </>
          )}
        </button>
      </div>
    </article>
  );
}
