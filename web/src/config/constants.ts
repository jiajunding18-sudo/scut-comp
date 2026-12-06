import type {
  Campus,
  Category,
  CompetitionStatus,
  ScutLevel,
} from '../types/competition';

/**
 * 赛事投稿与信息纠错表单链接。
 * 后续接入飞书表单（或腾讯文档/金山表单）时，直接替换此常量即可。
 */
export const FEEDBACK_FORM_URL =
  'https://example.feishu.cn/share/base/form/scut-comphub-submit';

/**
 * 合规免责声明（严格对齐根目录 AGENTS.md 第 3.2 条）。
 */
export const DISCLAIMER_TEXT =
  '华工校竞为学生自发维护的非官方信息聚合平台，所有赛事时间、分级与加分政策请以华南理工大学教务处、校团委及主办方官方原通知为准。';

export const DEFAULT_STATUS_FILTER: CompetitionStatus[] = ['urgent', 'open'];

export const ALL_STATUSES: CompetitionStatus[] = [
  'urgent',
  'open',
  'upcoming',
  'closed',
];

export const STATUS_META: Record<
  CompetitionStatus,
  { label: string; shortLabel: string; description: string }
> = {
  urgent: {
    label: '即将截止（≤7天）',
    shortLabel: '即将截止',
    description: '距离有效报名截止不足 7 天',
  },
  open: {
    label: '报名中',
    shortLabel: '报名中',
    description: '当前处于正常报名期',
  },
  upcoming: {
    label: '时间待定 / 预告',
    shortLabel: '时间待定',
    description: '校内与官方截止日期暂未公布',
  },
  closed: {
    label: '已截止',
    shortLabel: '已截止',
    description: '已超过有效报名截止时间',
  },
};

export const LEVEL_OPTIONS: ScutLevel[] = [
  '国家级',
  '省级',
  '校级',
  '院级',
];

export const CATEGORY_OPTIONS: Category[] = [
  '数学建模',
  '电子与硬件',
  '计算机与AI',
  '光电与物理',
  '机械与机器人',
  '创新创业',
  '文商与外语',
  '艺术与设计',
  '全学科通用',
  '其他',
];

export const CAMPUS_OPTIONS: Campus[] = ['五山', '大学城', '国际校区'];
