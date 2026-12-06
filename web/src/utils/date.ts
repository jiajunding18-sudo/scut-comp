const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const shanghaiDateTimeFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const shanghaiDateFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const shanghaiShortFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: 'numeric',
  day: 'numeric',
});

function extractParts(
  formatter: Intl.DateTimeFormat,
  iso: string,
): Record<string, string> | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return map;
}

/**
 * 格式化为东八区（Asia/Shanghai）标准日期时间：YYYY-MM-DD HH:mm
 */
export function formatDateTime(iso: string | null): string {
  if (!iso) return '待定';
  const parts = extractParts(shanghaiDateTimeFormatter, iso);
  if (!parts) return iso;
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

/**
 * 格式化为东八区（Asia/Shanghai）日期：YYYY-MM-DD
 */
export function formatDateOnly(iso: string | null): string {
  if (!iso) return '待定';
  const parts = extractParts(shanghaiDateFormatter, iso);
  if (!parts) return iso;
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/**
 * 格式化为简短月日：M月D日
 */
export function formatShortMonthDay(iso: string | null): string {
  if (!iso) return '待定';
  const parts = extractParts(shanghaiShortFormatter, iso);
  if (!parts) return iso;
  return `${parts.month}月${parts.day}日`;
}

/**
 * 根据剩余毫秒数输出克制准确的倒计时文案。
 */
export function formatCountdown(remainingMs: number | null): string {
  if (remainingMs === null) return '时间待定';
  if (remainingMs < 0) return '已截止';
  if (remainingMs < HOUR_MS) {
    return '不足 1 小时';
  }
  if (remainingMs < DAY_MS) {
    const hours = Math.ceil(remainingMs / HOUR_MS);
    return `剩 ${hours} 小时`;
  }
  const days = Math.ceil(remainingMs / DAY_MS);
  return `剩 ${days} 天`;
}

/**
 * 计算校内截止相比官方截止提前的天数（不足1天或反向时返回 null）。
 */
export function getDaysEarlier(
  schoolIso: string | null,
  officialIso: string | null,
): number | null {
  if (!schoolIso || !officialIso) return null;
  const schoolMs = new Date(schoolIso).getTime();
  const officialMs = new Date(officialIso).getTime();
  if (Number.isNaN(schoolMs) || Number.isNaN(officialMs)) return null;
  const diff = officialMs - schoolMs;
  if (diff < DAY_MS) return null;
  return Math.round(diff / DAY_MS);
}
