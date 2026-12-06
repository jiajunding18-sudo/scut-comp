import rawCompetitions from '../../../data/competitions.json';
import type { Competition } from '../types/competition';

/**
 * 静态加载构建期内联的赛事数据，仅保留 review_status === 'published' 的条目。
 */
export function loadPublishedCompetitions(): Competition[] {
  const list = rawCompetitions as Competition[];
  return list.filter((item) => item.meta?.review_status === 'published');
}
