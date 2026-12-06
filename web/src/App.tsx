import { useMemo, useState } from 'react';
import { CompetitionCard } from './components/CompetitionCard';
import { CompetitionDetailModal } from './components/CompetitionDetailModal';
import { FilterBar } from './components/FilterBar';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ALL_STATUSES, DEFAULT_STATUS_FILTER } from './config/constants';
import { loadPublishedCompetitions } from './data/loadCompetitions';
import type { CompetitionItem, FilterState } from './types/competition';
import {
  countByStatus,
  enrichCompetition,
  filterCompetitions,
  sortCompetitions,
} from './utils/competition';

function createDefaultFilters(): FilterState {
  return {
    query: '',
    statuses: [...DEFAULT_STATUS_FILTER],
    levels: [],
    categories: [],
    campuses: [],
  };
}

export default function App() {
  const [filters, setFilters] = useState<FilterState>(createDefaultFilters);
  const [selectedItem, setSelectedItem] = useState<CompetitionItem | null>(
    null,
  );

  const allItems = useMemo(() => {
    const nowMs = Date.now();
    const published = loadPublishedCompetitions();
    return sortCompetitions(
      published.map((comp) => enrichCompetition(comp, nowMs)),
    );
  }, []);

  const statusCounts = useMemo(
    () =>
      countByStatus(allItems, {
        query: filters.query,
        levels: filters.levels,
        categories: filters.categories,
        campuses: filters.campuses,
      }),
    [allItems, filters.query, filters.levels, filters.categories, filters.campuses],
  );

  const filteredItems = useMemo(
    () => filterCompetitions(allItems, filters),
    [allItems, filters],
  );

  const handleReset = () => {
    setFilters(createDefaultFilters());
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA]">
      <Header
        query={filters.query}
        onQueryChange={(query) =>
          setFilters((prev) => ({ ...prev, query }))
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
        <FilterBar
          filters={filters}
          statusCounts={statusCounts}
          totalMatched={filteredItems.length}
          totalAll={allItems.length}
          onChangeFilters={setFilters}
          onReset={handleReset}
        />

        {filteredItems.length > 0 ? (
          <section
            aria-label="赛事雷达列表"
            className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2"
          >
            {filteredItems.map((item) => (
              <CompetitionCard
                key={item.id}
                item={item}
                onSelect={setSelectedItem}
              />
            ))}
          </section>
        ) : (
          <section className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              当前筛选条件下暂无匹配赛事
            </p>
            <p className="mt-1 text-xs text-slate-500">
              可以尝试切换为“全部”状态或清空部分筛选条件
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    statuses: [...ALL_STATUSES],
                  }))
                }
                className="rounded-lg bg-[#1B365D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#132744]"
              >
                查看全部状态
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                重置所有筛选
              </button>
            </div>
          </section>
        )}
      </main>

      <Footer />

      <CompetitionDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
      />
    </div>
  );
}
