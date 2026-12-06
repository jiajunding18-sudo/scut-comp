import type {
  Competition,
  CompetitionItem,
  CompetitionStatus,
  EffectiveDeadlineSource,
  FilterState,
} from '../types/competition';

export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * 依据 AGENTS.md 实时计算有效报名截止日与动态状态：
 * - effective_deadline = school_signup ?? official_signup
 * - null -> upcoming
 * - now > effective_deadline -> closed
 * - remaining <= 7 days -> urgent
 * - else -> open
 */
export function enrichCompetition(
  competition: Competition,
  nowMs: number = Date.now(),
): CompetitionItem {
  const { school_signup, official_signup } = competition.deadlines;
  const effectiveDeadline = school_signup ?? official_signup;
  const effectiveDeadlineSource: EffectiveDeadlineSource = school_signup
    ? 'school_signup'
    : official_signup
      ? 'official_signup'
      : null;

  if (!effectiveDeadline) {
    return {
      ...competition,
      status: 'upcoming',
      effectiveDeadline: null,
      effectiveDeadlineSource: null,
      remainingMs: null,
    };
  }

  const deadlineMs = new Date(effectiveDeadline).getTime();
  if (Number.isNaN(deadlineMs)) {
    return {
      ...competition,
      status: 'upcoming',
      effectiveDeadline: null,
      effectiveDeadlineSource: null,
      remainingMs: null,
    };
  }

  const remainingMs = deadlineMs - nowMs;
  let status: CompetitionStatus;
  if (remainingMs < 0) {
    status = 'closed';
  } else if (remainingMs <= SEVEN_DAYS_MS) {
    status = 'urgent';
  } else {
    status = 'open';
  }

  return {
    ...competition,
    status,
    effectiveDeadline,
    effectiveDeadlineSource,
    remainingMs,
  };
}

function getBucketPriority(status: CompetitionStatus): number {
  if (status === 'urgent' || status === 'open') return 0;
  if (status === 'upcoming') return 1;
  return 2;
}

/**
 * 默认排序规则：
 * 1. 活跃赛事（urgent / open）按有效报名截止日由近到远升序；
 * 2. 时间待定（upcoming）次之，按最近更新时间降序；
 * 3. 已截止（closed）沉底，按截止日由近到远降序。
 */
export function sortCompetitions(items: CompetitionItem[]): CompetitionItem[] {
  return [...items].sort((a, b) => {
    const bucketDiff =
      getBucketPriority(a.status) - getBucketPriority(b.status);
    if (bucketDiff !== 0) return bucketDiff;

    const bucket = getBucketPriority(a.status);
    if (bucket === 0) {
      const aTime = a.effectiveDeadline
        ? new Date(a.effectiveDeadline).getTime()
        : Number.MAX_SAFE_INTEGER;
      const bTime = b.effectiveDeadline
        ? new Date(b.effectiveDeadline).getTime()
        : Number.MAX_SAFE_INTEGER;
      if (aTime !== bTime) return aTime - bTime;
    } else if (bucket === 1) {
      const aUpdated = new Date(a.meta.updated_at).getTime();
      const bUpdated = new Date(b.meta.updated_at).getTime();
      if (aUpdated !== bUpdated) return bUpdated - aUpdated;
    } else {
      const aTime = a.effectiveDeadline
        ? new Date(a.effectiveDeadline).getTime()
        : 0;
      const bTime = b.effectiveDeadline
        ? new Date(b.effectiveDeadline).getTime()
        : 0;
      if (aTime !== bTime) return bTime - aTime;
    }

    return a.id.localeCompare(b.id);
  });
}

/**
 * 关键词匹配：覆盖赛事全称、简称、主办单位、面向专业（支持空格多词）。
 */
export function matchesSearch(item: CompetitionItem, query: string): boolean {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return true;

  const haystack = [
    item.title,
    item.short_name,
    item.organizer,
    ...item.target_majors,
  ]
    .join(' ')
    .toLowerCase();

  const tokens = trimmed.split(/\s+/);
  return tokens.every((token) => haystack.includes(token));
}

function matchesDimensionFilters(
  item: CompetitionItem,
  filters: Omit<FilterState, 'statuses'>,
): boolean {
  if (!matchesSearch(item, filters.query)) return false;

  if (
    filters.levels.length > 0 &&
    !filters.levels.includes(item.scut_level)
  ) {
    return false;
  }

  if (
    filters.categories.length > 0 &&
    !item.category.some((cat) => filters.categories.includes(cat))
  ) {
    return false;
  }

  if (
    filters.campuses.length > 0 &&
    !item.campuses.some((campus) => filters.campuses.includes(campus))
  ) {
    return false;
  }

  return true;
}

export function filterCompetitions(
  items: CompetitionItem[],
  filters: FilterState,
): CompetitionItem[] {
  return items.filter((item) => {
    if (
      filters.statuses.length > 0 &&
      !filters.statuses.includes(item.status)
    ) {
      return false;
    }
    return matchesDimensionFilters(item, filters);
  });
}

export function countByStatus(
  items: CompetitionItem[],
  filters: Omit<FilterState, 'statuses'>,
): Record<CompetitionStatus, number> {
  const counts: Record<CompetitionStatus, number> = {
    urgent: 0,
    open: 0,
    upcoming: 0,
    closed: 0,
  };

  for (const item of items) {
    if (matchesDimensionFilters(item, filters)) {
      counts[item.status] += 1;
    }
  }

  return counts;
}
