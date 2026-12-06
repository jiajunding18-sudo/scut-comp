import { useEffect, useState } from 'react';
import {
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  GraduationCap,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import { STATUS_META } from '../config/constants';
import type { CompetitionItem } from '../types/competition';
import { formatCountdown, formatDateTime } from '../utils/date';
import { downloadCompetitionIcs } from '../utils/ics';

interface CompetitionDetailModalProps {
  item: CompetitionItem | null;
  onClose: () => void;
}

interface TimelineNode {
  key: string;
  label: string;
  iso: string | null;
  isEffective: boolean;
  hint?: string;
}

export function CompetitionDetailModal({
  item,
  onClose,
}: CompetitionDetailModalProps) {
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    if (!item) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [item, onClose]);

  useEffect(() => {
    setDownloaded(false);
  }, [item?.id]);

  if (!item) return null;

  const isUrgent = item.status === 'urgent';
  const teamSizeLabel =
    item.team_rule.min_size === item.team_rule.max_size
      ? `${item.team_rule.min_size} 人`
      : `${item.team_rule.min_size} – ${item.team_rule.max_size} 人`;

  const nowMs = Date.now();
  const timelineNodes: TimelineNode[] = [
    {
      key: 'school_signup',
      label: '校内报名截止',
      iso: item.deadlines.school_signup,
      isEffective: item.effectiveDeadlineSource === 'school_signup',
      hint: item.deadlines.school_signup
        ? undefined
        : '未单设校内截止或暂未公布',
    },
    {
      key: 'official_signup',
      label: '官方报名截止',
      iso: item.deadlines.official_signup,
      isEffective: item.effectiveDeadlineSource === 'official_signup',
      hint: item.deadlines.official_signup
        ? undefined
        : '仅校内选拔或暂未公布',
    },
    {
      key: 'submission',
      label: '作品提交截止',
      iso: item.deadlines.submission,
      isEffective: false,
      hint: item.deadlines.submission ? undefined : '无需提前提交或暂未公布',
    },
  ];

  const handleDownload = () => {
    const ok = downloadCompetitionIcs(item);
    if (ok) {
      setDownloaded(true);
      window.setTimeout(() => setDownloaded(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-end bg-slate-900/45 backdrop-blur-[1px] sm:items-stretch"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:h-full sm:max-h-full sm:max-w-xl sm:rounded-none"
      >
        {/* 抽屉顶部栏 */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold tabular-nums ${
                  isUrgent
                    ? 'bg-[#A6192E] text-white'
                    : item.status === 'open'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : item.status === 'upcoming'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        : 'bg-slate-100 text-slate-600'
                }`}
              >
                {STATUS_META[item.status].shortLabel}
                {item.effectiveDeadline && item.status !== 'closed'
                  ? ` · ${formatCountdown(item.remainingMs)}`
                  : ''}
              </span>

              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {item.scut_level}
              </span>

              {item.scut_tier && (
                <span className="rounded-md bg-[#1B365D]/10 px-2 py-0.5 text-xs font-semibold text-[#1B365D]">
                  {item.scut_tier}
                </span>
              )}
            </div>

            <h2
              id="detail-modal-title"
              className="mt-2.5 text-lg font-bold leading-snug text-slate-900 sm:text-xl"
            >
              {item.short_name}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500 sm:text-sm">
              {item.title}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭详情"
            className="shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 主体滚动区 */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* 规则摘要 */}
          <section className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B365D]">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>规则摘要</span>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
              {item.summary}
            </p>
          </section>

          {/* 完整时间轴 */}
          <section>
            <h3 className="text-sm font-semibold text-slate-900">
              关键时间轴（北京时间 UTC+8）
            </h3>
            <ol className="mt-3 space-y-0 border-l-2 border-slate-200 pl-4 ml-1.5">
              {timelineNodes.map((node) => {
                const nodeMs = node.iso ? new Date(node.iso).getTime() : null;
                const isPast = nodeMs !== null && nodeMs < nowMs;
                const isNodeUrgent =
                  nodeMs !== null &&
                  nodeMs >= nowMs &&
                  nodeMs - nowMs <= 7 * 24 * 60 * 60 * 1000;

                return (
                  <li key={node.key} className="relative pb-4 last:pb-0">
                    <span
                      className={`absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 border-white ${
                        !node.iso
                          ? 'bg-slate-300'
                          : isPast
                            ? 'bg-slate-400'
                            : isNodeUrgent
                              ? 'bg-[#A6192E]'
                              : 'bg-[#1B365D]'
                      }`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-700">
                          {node.label}
                        </span>
                        {node.isEffective && (
                          <span className="rounded bg-[#1B365D]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#1B365D]">
                            日历提醒锚点
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          !node.iso
                            ? 'text-slate-400'
                            : isPast
                              ? 'text-slate-400 line-through'
                              : isNodeUrgent
                                ? 'text-[#A6192E]'
                                : 'text-slate-900'
                        }`}
                      >
                        {node.iso ? formatDateTime(node.iso) : '暂未公布 / 无'}
                      </span>
                    </div>
                    {node.hint && (
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {node.hint}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </section>

          {/* 组队与参赛要求 */}
          <section className="space-y-3 rounded-xl border border-slate-200/80 p-3.5">
            <h3 className="text-sm font-semibold text-slate-900">
              组队与参赛要求
            </h3>

            <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <Users
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-slate-500">组队人数与跨专业</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-medium text-slate-900">
                    <span className="tabular-nums">{teamSizeLabel}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[11px] ${
                        item.team_rule.cross_major_allowed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {item.team_rule.cross_major_allowed
                        ? '允许跨专业组队'
                        : '不支持跨专业组队'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Building2
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-slate-500">校内主办 / 承办</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {item.organizer}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-slate-500">面向校区</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {item.campuses.join('、')}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <GraduationCap
                  className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
                  aria-hidden="true"
                />
                <div>
                  <div className="text-slate-500">面向专业</div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {item.target_majors.join('、')}
                  </div>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-2.5">
              <div className="text-[11px] text-slate-500">赛事权益与学科分类</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {item.benefit_tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded bg-[#1B365D]/8 px-2 py-0.5 text-[11px] font-medium text-[#1B365D]"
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
            </div>
          </section>

          {/* 信息来源元数据 */}
          <section className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div>
              信息来源：{item.source.platform}（发布于 {item.source.published_at}）
            </div>
            <div className="inline-flex items-center gap-1 tabular-nums">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {item.meta.is_verified ? '已人工核验' : '待人工核验'} · 更新于{' '}
                {formatDateTime(item.meta.updated_at)}
              </span>
            </div>
          </section>
        </div>

        {/* 底部固定操作栏 */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:flex-nowrap">
          <button
            type="button"
            disabled={!item.effectiveDeadline}
            onClick={handleDownload}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors sm:flex-initial sm:text-sm ${
              !item.effectiveDeadline
                ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                : downloaded
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-800 hover:border-[#1B365D] hover:text-[#1B365D]'
            }`}
          >
            {downloaded ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>已导出 .ics（含提前3天提醒）</span>
              </>
            ) : (
              <>
                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {item.effectiveDeadline
                    ? '加入日历 (.ics)'
                    : '时间待定，暂不可加入日历'}
                </span>
              </>
            )}
          </button>

          <a
            href={item.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#132744] sm:text-sm"
          >
            <span>查看官方原通知</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
