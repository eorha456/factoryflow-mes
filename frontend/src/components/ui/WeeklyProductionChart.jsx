import { formatNumber } from '../../utils/format';

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

function formatShortDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(y, m - 1, d);
  const weekday = WEEKDAY_LABELS[dateObj.getDay()] || '';
  return `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')} (${weekday})`;
}

export default function WeeklyProductionChart({ trend = [], selectedDate, onSelectDate }) {
  if (!trend || trend.length === 0) {
    return null;
  }

  const maxTotal = Math.max(...trend.map((d) => d.totalQuantity || 0), 1);
  const weeklyGood = trend.reduce((sum, d) => sum + (d.goodQuantity || 0), 0);
  const weeklyDefect = trend.reduce((sum, d) => sum + (d.defectQuantity || 0), 0);
  const weeklyTotal = weeklyGood + weeklyDefect;
  const weeklyDefectRate =
    weeklyTotal > 0 ? ((weeklyDefect * 100) / weeklyTotal).toFixed(1) : '0.0';

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h3 className="card-title">최근 7일 생산량 · 불량률 추이</h3>
          <p className="chart-subtitle">
            막대를 클릭하면 해당 날짜로 기준일을 전환해 KPI를 확인할 수 있습니다.
          </p>
        </div>
        <div className="chart-legend-wrap">
          <span className="chart-legend-item">
            <span className="legend-dot good" />
            양품 ({formatNumber(weeklyGood)})
          </span>
          <span className="chart-legend-item">
            <span className="legend-dot defect" />
            불량 ({formatNumber(weeklyDefect)})
          </span>
          <span className="chart-summary-pill">
            7일 합계 <strong>{formatNumber(weeklyTotal)}</strong> · 평균 불량률{' '}
            <strong>{weeklyDefectRate}%</strong>
          </span>
        </div>
      </div>

      <div className="trend-chart-grid" role="list" aria-label="최근 7일 일별 생산 추이">
        {trend.map((day) => {
          const isSelected = day.date === selectedDate;
          const totalRatio = day.totalQuantity > 0 ? Math.max((day.totalQuantity / maxTotal) * 100, 6) : 0;
          const goodShare =
            day.totalQuantity > 0 ? (day.goodQuantity / day.totalQuantity) * 100 : 0;
          const defectShare =
            day.totalQuantity > 0 ? (day.defectQuantity / day.totalQuantity) * 100 : 0;
          const isHighDefect = day.defectRate >= 5.0;

          return (
            <button
              key={day.date}
              type="button"
              role="listitem"
              className={`trend-col ${isSelected ? 'active' : ''}`}
              onClick={() => onSelectDate && onSelectDate(day.date)}
              title={`${day.date} — 양품 ${formatNumber(day.goodQuantity)}, 불량 ${formatNumber(
                day.defectQuantity
              )} (불량률 ${day.defectRate.toFixed(1)}%)`}
            >
              <div className="trend-top-meta">
                <span className="trend-total-num">
                  {day.totalQuantity > 0 ? formatNumber(day.totalQuantity) : '-'}
                </span>
                <span
                  className={`trend-rate-pill ${
                    day.totalQuantity === 0
                      ? 'empty'
                      : isHighDefect
                      ? 'danger'
                      : 'normal'
                  }`}
                >
                  {day.totalQuantity > 0 ? `불량 ${day.defectRate.toFixed(1)}%` : '실적 없음'}
                </span>
              </div>

              <div className="trend-bar-track">
                {day.totalQuantity > 0 ? (
                  <div className="trend-bar-stack" style={{ height: `${totalRatio}%` }}>
                    {day.defectQuantity > 0 && (
                      <div
                        className="trend-bar-defect"
                        style={{ height: `${Math.max(defectShare, 8)}%` }}
                      />
                    )}
                    {day.goodQuantity > 0 && (
                      <div
                        className="trend-bar-good"
                        style={{ height: `${goodShare}%` }}
                      />
                    )}
                  </div>
                ) : (
                  <div className="trend-bar-zero" />
                )}
              </div>

              <div className="trend-date-label">{formatShortDate(day.date)}</div>
              <div className="trend-sub-qty">
                {day.totalQuantity > 0
                  ? `양 ${formatNumber(day.goodQuantity)} · 불 ${formatNumber(day.defectQuantity)}`
                  : '0건'}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
