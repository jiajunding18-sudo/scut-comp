export type Category =
  | '数学建模'
  | '电子与硬件'
  | '计算机与AI'
  | '光电与物理'
  | '机械与机器人'
  | '创新创业'
  | '文商与外语'
  | '艺术与设计'
  | '全学科通用'
  | '其他';

export type Campus = '五山' | '大学城' | '国际校区';

export type ScutLevel = '国家级' | '省级' | '校级' | '院级';

export type ScutTier = '校定A类' | '校定B类' | '校定C类' | null;

export type BenefitTag =
  | '保研参考'
  | '创新学分'
  | '综测加分'
  | '免报名费'
  | '有奖金';

export type ReviewStatus = 'published' | 'archived';

export interface CompetitionDeadlines {
  school_signup: string | null;
  official_signup: string | null;
  submission: string | null;
}

export interface TeamRule {
  min_size: number;
  max_size: number;
  cross_major_allowed: boolean;
}

export interface CompetitionSource {
  url: string;
  platform: string;
  published_at: string;
}

export interface CompetitionMeta {
  content_hash: string;
  review_status: ReviewStatus;
  is_verified: boolean;
  updated_at: string;
}

export interface Competition {
  id: string;
  title: string;
  short_name: string;
  category: Category[];
  target_majors: string[];
  campuses: Campus[];
  scut_level: ScutLevel;
  scut_tier: ScutTier;
  benefit_tags: BenefitTag[];
  organizer: string;
  deadlines: CompetitionDeadlines;
  team_rule: TeamRule;
  summary: string;
  source: CompetitionSource;
  meta: CompetitionMeta;
}

export type CompetitionStatus = 'urgent' | 'open' | 'upcoming' | 'closed';

export type EffectiveDeadlineSource = 'school_signup' | 'official_signup' | null;

export interface CompetitionItem extends Competition {
  status: CompetitionStatus;
  effectiveDeadline: string | null;
  effectiveDeadlineSource: EffectiveDeadlineSource;
  remainingMs: number | null;
}

export interface FilterState {
  query: string;
  statuses: CompetitionStatus[];
  levels: ScutLevel[];
  categories: Category[];
  campuses: Campus[];
}
