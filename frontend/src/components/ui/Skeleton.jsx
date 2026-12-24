/**
 * 공통 스켈레톤 UI 컴포넌트 모음.
 * - Skeleton: 기본 막대/박스 형태
 * - TableSkeleton: 테이블형 화면(품목, 거래처, BOM, 재고, 작업지시) 로딩용
 * - DashboardSkeleton: 대시보드(KPI 4개 + 7일 차트 + 하단 2개 패널) 로딩용
 */
export function Skeleton({
  width = '100%',
  height = 14,
  radius,
  variant,
  className = '',
  style,
}) {
  const classes = ['skeleton-block'];
  if (variant === 'pill') classes.push('skeleton-pill');
  if (variant === 'circle') classes.push('skeleton-circle');
  if (className) classes.push(className);

  return (
    <span
      className={classes.join(' ')}
      style={{
        width,
        height,
        ...(radius !== undefined ? { borderRadius: radius } : {}),
        ...style,
      }}
      aria-hidden="true"
    />
  );
}

/**
 * columns 배열 요소는 다음 형식을 지원합니다:
 * { label: '컬럼명', width: '70%', align?: 'right', variant?: 'pill' | 'progress' | 'double' }
 */
export function TableSkeleton({
  columns = [],
  rows = 6,
  tableClassName = '',
  wrapClassName = '',
  label = '데이터를 불러오는 중',
}) {
  return (
    <div
      className={`table-wrap${wrapClassName ? ` ${wrapClassName}` : ''}`}
      role="status"
      aria-busy="true"
      aria-label={label}
    >
      <table className={`skeleton-table${tableClassName ? ` ${tableClassName}` : ''}`}>
        <thead>
          <tr>
            {columns.map((col, idx) => (
              <th
                key={`${col.label}-${idx}`}
                className={col.align === 'right' ? 'text-right' : undefined}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <tr key={rowIdx}>
              {columns.map((col, colIdx) => {
                const isRight = col.align === 'right';
                const baseWidth = col.width || (rowIdx % 2 === 0 ? '72%' : '56%');
                const variedWidth =
                  typeof col.width === 'string' && col.variant !== 'pill'
                    ? col.width
                    : rowIdx % 3 === 1
                    ? '64%'
                    : rowIdx % 3 === 2
                    ? '82%'
                    : baseWidth;

                return (
                  <td
                    key={`${col.label}-${colIdx}`}
                    className={isRight ? 'text-right' : undefined}
                  >
                    {col.variant === 'pill' ? (
                      <Skeleton
                        width={col.width || 62}
                        height={24}
                        variant="pill"
                        className={isRight ? 'skeleton-align-right' : 'skeleton-inline'}
                      />
                    ) : col.variant === 'double' ? (
                      <div className="skeleton-cell-stack">
                        <Skeleton width={rowIdx % 2 === 0 ? '78%' : '62%'} height={14} />
                        <Skeleton width="44%" height={11} />
                      </div>
                    ) : col.variant === 'progress' ? (
                      <div className="skeleton-progress-row">
                        <Skeleton width="72%" height={10} variant="pill" />
                        <Skeleton width={38} height={12} />
                      </div>
                    ) : col.variant === 'actions' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Skeleton width={52} height={28} radius={6} />
                        <Skeleton width={52} height={28} radius={6} />
                      </div>
                    ) : (
                      <Skeleton
                        width={variedWidth}
                        height={14}
                        className={isRight ? 'skeleton-align-right' : ''}
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CHART_BAR_HEIGHTS = ['38%', '64%', '52%', '84%', '60%', '72%', '46%'];

const DASHBOARD_ORDER_COLUMNS = [
  { label: '지시번호', width: 96 },
  { label: '완제품', variant: 'double' },
  { label: '양품 / 목표', width: 84, align: 'right' },
  { label: '진행률', variant: 'progress' },
  { label: '상태', variant: 'pill', width: 64 },
  { label: '정지 사유 / 비고', width: '74%' },
];

const DASHBOARD_STOCK_COLUMNS = [
  { label: '품목코드', width: 86 },
  { label: '품목명', width: '72%' },
  { label: '구분', variant: 'pill', width: 58 },
  { label: '현재고', width: 66, align: 'right' },
  { label: '안전재고', width: 66, align: 'right' },
  { label: '부족 수량', width: 68, align: 'right' },
];

export function DashboardSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="대시보드 데이터를 불러오는 중">
      <section className="kpi-grid">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="kpi-card skeleton-kpi-card">
            <div className="skeleton-kpi-top">
              <Skeleton width="52%" height={14} />
              <Skeleton width={32} height={32} variant="circle" />
            </div>
            <Skeleton width="44%" height={30} style={{ marginTop: 4 }} />
            <Skeleton width="78%" height={12} style={{ marginTop: 2 }} />
          </div>
        ))}
      </section>

      <div className="card">
        <div className="card-header">
          <div>
            <Skeleton width={170} height={18} />
            <Skeleton width={260} height={12} style={{ marginTop: 8 }} />
          </div>
          <div className="chart-legend-wrap">
            <Skeleton width={56} height={14} />
            <Skeleton width={56} height={14} />
            <Skeleton width={120} height={24} variant="pill" />
          </div>
        </div>
        <div className="trend-chart-grid">
          {CHART_BAR_HEIGHTS.map((barHeight, idx) => (
            <div key={idx} className="trend-col skeleton-trend-col">
              <div className="trend-top-meta">
                <Skeleton width={36} height={14} />
                <Skeleton width={42} height={18} variant="pill" />
              </div>
              <div className="skeleton-trend-bar-track">
                <Skeleton width="100%" height={barHeight} radius={6} />
              </div>
              <Skeleton width={44} height={12} style={{ marginTop: 10 }} />
              <Skeleton width={54} height={10} style={{ marginTop: 4 }} />
            </div>
          ))}
        </div>
      </div>

      <section className="dashboard-panels">
        <div className="card">
          <div className="card-header">
            <Skeleton width={210} height={18} />
            <Skeleton width={110} height={32} radius={6} />
          </div>
          <TableSkeleton
            columns={DASHBOARD_ORDER_COLUMNS}
            rows={4}
            tableClassName="dashboard-table"
            wrapClassName="dashboard-table-wrap"
            label="진행 작업지시 불러오는 중"
          />
        </div>

        <div className="card">
          <div className="card-header">
            <Skeleton width={190} height={18} />
            <Skeleton width={118} height={32} radius={6} />
          </div>
          <TableSkeleton
            columns={DASHBOARD_STOCK_COLUMNS}
            rows={4}
            tableClassName="dashboard-table"
            wrapClassName="dashboard-table-wrap"
            label="안전재고 경고 불러오는 중"
          />
        </div>
      </section>
    </div>
  );
}
