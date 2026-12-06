import type { CompetitionItem } from '../types/competition';
import { formatDateTime } from './date';

const utf8Encoder = new TextEncoder();

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * 格式化为 RFC 5545 标准 UTC 时间戳：YYYYMMDDTHHMMSSZ
 */
export function formatUtcIcsDate(date: Date): string {
  return (
    String(date.getUTCFullYear()) +
    pad2(date.getUTCMonth() + 1) +
    pad2(date.getUTCDate()) +
    'T' +
    pad2(date.getUTCHours()) +
    pad2(date.getUTCMinutes()) +
    pad2(date.getUTCSeconds()) +
    'Z'
  );
}

/**
 * RFC 5545 Section 3.3.11 文本转义（反斜杠、分号、逗号与换行）。
 */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * 按 RFC 5545 Section 3.1 规定以 UTF-8 字节长度（<= 75 octets）折行，
 * 确保绝不截断多字节中文 UTF-8 字符。
 */
export function foldIcsLine(line: string): string {
  if (utf8Encoder.encode(line).length <= 75) {
    return line;
  }

  const lines: string[] = [];
  let current = '';
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = utf8Encoder.encode(char).length;
    if (currentBytes + charBytes > 75 && current.length > 0) {
      lines.push(current);
      current = ' ' + char;
      currentBytes = 1 + charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }

  if (current.length > 0) {
    lines.push(current);
  }

  return lines.join('\r\n');
}

/**
 * 生成符合 RFC 5545 的 .ics 日历字符串（含提前 3 天 VALARM 提醒）。
 */
export function buildCompetitionIcs(
  item: CompetitionItem,
  now: Date = new Date(),
): string | null {
  if (!item.effectiveDeadline) {
    return null;
  }

  const deadlineDate = new Date(item.effectiveDeadline);
  if (Number.isNaN(deadlineDate.getTime())) {
    return null;
  }

  const deadlineEndDate = new Date(deadlineDate.getTime() + 60 * 1000);
  const deadlineTypeLabel =
    item.effectiveDeadlineSource === 'school_signup'
      ? '校内报名截止'
      : '官方报名截止';

  const teamRange =
    item.team_rule.min_size === item.team_rule.max_size
      ? `${item.team_rule.min_size}人`
      : `${item.team_rule.min_size}-${item.team_rule.max_size}人`;
  const crossMajorLabel = item.team_rule.cross_major_allowed
    ? '允许跨专业'
    : '限制指定专业';

  const summaryTitle = `[华工校竞] ${item.short_name || item.title} · ${deadlineTypeLabel}`;

  const descriptionLines = [
    `赛事全称：${item.title}`,
    `主办单位：${item.organizer}`,
    `赛事级别：${item.scut_level}${item.scut_tier ? ` / ${item.scut_tier}` : ''}`,
    `面向校区：${item.campuses.join('、')}`,
    `组队要求：${teamRange}（${crossMajorLabel}）`,
    `校内报名截止：${formatDateTime(item.deadlines.school_signup)}`,
    `官方报名截止：${formatDateTime(item.deadlines.official_signup)}`,
    `作品提交截止：${formatDateTime(item.deadlines.submission)}`,
    `赛事摘要：${item.summary}`,
    `官方原通知：${item.source.url}`,
  ];

  const alarmDescription = `提醒：${item.short_name || item.title} 距离${deadlineTypeLabel}还有 3 天`;

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SCUT CompHub//Competition Radar V1.0//ZH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${item.id}-${deadlineDate.getTime()}@scut-comphub.local`,
    `DTSTAMP:${formatUtcIcsDate(now)}`,
    `DTSTART:${formatUtcIcsDate(deadlineDate)}`,
    `DTEND:${formatUtcIcsDate(deadlineEndDate)}`,
    `SUMMARY:${escapeIcsText(summaryTitle)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    `LOCATION:${escapeIcsText(`华南理工大学（${item.campuses.join('/')}）`)}`,
    `URL:${item.source.url}`,
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(alarmDescription)}`,
    'TRIGGER:-P3D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return rawLines.map(foldIcsLine).join('\r\n') + '\r\n';
}

/**
 * 触发纯前端 .ics 日历文件下载（UTF-8 无 BOM，支持中文标题不乱码）。
 */
export function downloadCompetitionIcs(item: CompetitionItem): boolean {
  const icsContent = buildCompetitionIcs(item);
  if (!icsContent) return false;

  const blob = new Blob([icsContent], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  const baseName = (item.short_name || item.id)
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim();
  const fileName = `${baseName}-报名截止.ics`;

  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
