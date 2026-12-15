import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Inbox, LayoutGrid, Search, Table2 } from 'lucide-react';
import { Button } from './Button.tsx';
import { EmptyState, Skeleton } from './Feedback.tsx';

export interface Column<T> {
  key: string;
  header: string;
  align?: 'left' | 'right';
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  renderCard,
  defaultView,
  loading = false,
  searchPlaceholder = 'Search...',
  searchKeys,
  filterSlot,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your filters or create a new record.',
  emptyAction,
  pageSize = 10,
}: {
  rows: T[];
  columns: Array<Column<T>>;
  renderCard?: (row: T) => ReactNode;
  defaultView?: 'cards' | 'table';
  loading?: boolean;
  searchPlaceholder?: string;
  searchKeys?: Array<(row: T) => string>;
  filterSlot?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  pageSize?: number;
}) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>(
    defaultView ?? (renderCard ? 'cards' : 'table'),
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = rows;
    if (q && searchKeys && searchKeys.length > 0) {
      list = rows.filter((r) => searchKeys.some((fn) => fn(r).toLowerCase().includes(q)));
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        list = [...list].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          const cmp = typeof av === 'number' && typeof bv === 'number'
            ? av - bv
            : String(av).localeCompare(String(bv));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, search, searchKeys, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
    setPage(1);
  };

  const activeView = renderCard ? viewMode : 'table';

  return (
    <div className="card">
      {(searchKeys || filterSlot || renderCard) && (
        <div className="table-toolbar">
          {searchKeys ? (
            <div className="table-search-wrap">
              <Search size={15} className="table-search-icon" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={searchPlaceholder}
                className="field-control table-search-input"
              />
            </div>
          ) : (
            <div />
          )}
          <div className="table-filters">
            {filterSlot}
            {renderCard && (
              <div className="view-toggle" role="group" aria-label="View mode">
                <button
                  type="button"
                  className={`view-toggle-btn ${activeView === 'cards' ? 'active' : ''}`}
                  onClick={() => setViewMode('cards')}
                >
                  <LayoutGrid size={14} /> Cards
                </button>
                <button
                  type="button"
                  className={`view-toggle-btn ${activeView === 'table' ? 'active' : ''}`}
                  onClick={() => setViewMode('table')}
                >
                  <Table2 size={14} /> Table
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height="34px" />
          ))}
        </div>
      ) : paged.length === 0 ? (
        <EmptyState
          icon={<Inbox size={22} />}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <>
          {activeView === 'cards' && renderCard ? (
            <div className="entity-cards-grid">
              {paged.map((row, idx) => (
                <div key={idx} className="entity-card">
                  {renderCard(row)}
                </div>
              ))}
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={`${col.align === 'right' ? 'align-right' : ''} ${col.sortable ? 'sortable' : ''}`.trim()}
                        onClick={col.sortable ? () => toggleSort(col.key) : undefined}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          {col.header}
                          {col.sortable && sortKey === col.key && (
                            sortDir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                          )}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paged.map((row, idx) => (
                    <tr key={idx}>
                      {columns.map((col) => (
                        <td key={col.key} className={col.align === 'right' ? 'align-right' : undefined}>
                          {col.render(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {filtered.length > pageSize && (
            <div className="table-pagination">
              <span>
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filtered.length)} of {filtered.length}
              </span>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <Button variant="secondary" size="sm" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
                  <ChevronLeft size={14} /> Prev
                </Button>
                <span className="num">
                  {safePage} / {totalPages}
                </span>
                <Button variant="secondary" size="sm" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>
                  Next <ChevronRight size={14} />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
