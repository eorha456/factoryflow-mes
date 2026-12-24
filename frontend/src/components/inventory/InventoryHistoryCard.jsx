import { useMemo, useState } from 'react';
import StatusBadge, { transactionTypeVariant } from '../StatusBadge';
import EmptyState from '../ui/EmptyState';
import { IconDownload, IconSearch } from '../ui/Icons';
import { useToast } from '../../context/ToastContext';
import { downloadCsv } from '../../utils/csv';
import {
  formatDateTime,
  formatNumber,
  getDaysAgoIso,
  getTodayIso,
  toLocalDateKey,
} from '../../utils/format';

export default function InventoryHistoryCard({
  histories,
  activeItems,
  historyItemId,
  onHistoryItemIdChange,
  historyTxType,
  onHistoryTxTypeChange,
}) {
  const toast = useToast();
  const [historyPeriod, setHistoryPeriod] = useState('all');
  const [historyCustomDate, setHistoryCustomDate] = useState(getTodayIso());
  const [historySearch, setHistorySearch] = useState('');

  const filteredHistories = useMemo(() => {
    const todayKey = getTodayIso();
    const weekStartKey = getDaysAgoIso(6);
    const keyword = historySearch.trim().toLowerCase();

    return histories.filter((h) => {
      const dateKey = toLocalDateKey(h.createdAt);
      if (historyPeriod === 'today' && dateKey !== todayKey) return false;
      if (historyPeriod === 'week' && (dateKey < weekStartKey || dateKey > todayKey)) return false;
      if (historyPeriod === 'custom' && historyCustomDate && dateKey !== historyCustomDate) {
        return false;
      }
      if (!keyword) return true;
      return (
        (h.itemCode && h.itemCode.toLowerCase().includes(keyword)) ||
        (h.itemName && h.itemName.toLowerCase().includes(keyword)) ||
        (h.partnerName && h.partnerName.toLowerCase().includes(keyword)) ||
        (h.remark && h.remark.toLowerCase().includes(keyword))
      );
    });
  }, [histories, historyPeriod, historyCustomDate, historySearch]);

  const historySummary = useMemo(() => {
    let totalIncrease = 0;
    let totalDecrease = 0;
    filteredHistories.forEach((h) => {
      if (h.changeQuantity >= 0) {
        totalIncrease += h.changeQuantity;
      } else {
        totalDecrease += Math.abs(h.changeQuantity);
      }
    });
    return { totalIncrease, totalDecrease };
  }, [filteredHistories]);

  function handleDownloadCsv() {
    downloadCsv({
      filename: `factoryflow-inventory-histories-${getTodayIso()}.csv`,
      headers: [
        '일시',
        '유형',
        '품목코드',
        '품목명',
        '거래처',
        '변동전',
        '변동량',
        '변동후',
        '단위',
        '비고',
      ],
      rows: filteredHistories.map((h) => [
        formatDateTime(h.createdAt),
        h.transactionTypeDescription,
        h.itemCode,
        h.itemName,
        h.partnerName || '',
        h.beforeQuantity,
        h.changeQuantity,
        h.afterQuantity,
        h.unit,
        h.remark || '',
      ]),
    });
    toast.success(`재고 수불 이력 ${filteredHistories.length}건을 CSV로 다운로드했습니다.`);
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">
          재고 수불 이력 ({filteredHistories.length}
          {filteredHistories.length !== histories.length ? ` / 전체 ${histories.length}` : ''}건)
        </h3>
        <div className="filter-bar">
          <div className="search-input-wrap">
            <span className="search-icon">
              <IconSearch size={15} />
            </span>
            <input
              type="search"
              className="search-input"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="품목·거래처·비고 검색"
              aria-label="재고 수불 이력 검색"
            />
          </div>
          <select value={historyItemId} onChange={(e) => onHistoryItemIdChange(e.target.value)}>
            <option value="">전체 품목</option>
            {activeItems.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.itemCode}] {item.itemName}
              </option>
            ))}
          </select>
          <select value={historyTxType} onChange={(e) => onHistoryTxTypeChange(e.target.value)}>
            <option value="">전체 유형</option>
            <option value="INBOUND">입고</option>
            <option value="OUTBOUND">출고</option>
            <option value="PRODUCTION_IN">생산 입고</option>
            <option value="PRODUCTION_OUT">생산 투입</option>
            <option value="ADJUST">재고 조정</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={filteredHistories.length === 0}
            onClick={handleDownloadCsv}
          >
            <IconDownload size={14} />
            <span>CSV 다운로드</span>
          </button>
        </div>
      </div>

      <div className="result-toolbar">
        <div className="filter-bar">
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab-btn ${historyPeriod === 'all' ? 'active' : ''}`}
              onClick={() => setHistoryPeriod('all')}
            >
              전체 기간
            </button>
            <button
              type="button"
              className={`tab-btn ${historyPeriod === 'today' ? 'active' : ''}`}
              onClick={() => setHistoryPeriod('today')}
            >
              오늘
            </button>
            <button
              type="button"
              className={`tab-btn ${historyPeriod === 'week' ? 'active' : ''}`}
              onClick={() => setHistoryPeriod('week')}
            >
              최근 7일
            </button>
            <button
              type="button"
              className={`tab-btn ${historyPeriod === 'custom' ? 'active' : ''}`}
              onClick={() => setHistoryPeriod('custom')}
            >
              날짜 지정
            </button>
          </div>

          {historyPeriod === 'custom' && (
            <input
              type="date"
              aria-label="조회할 수불 이력 날짜"
              value={historyCustomDate}
              onChange={(e) => setHistoryCustomDate(e.target.value)}
            />
          )}
        </div>

        <div className="result-summary-strip">
          <span>
            조회 건수: <strong>{formatNumber(filteredHistories.length)}건</strong>
          </span>
          <span style={{ color: 'var(--success)' }}>
            증가 합계: <strong>+{formatNumber(historySummary.totalIncrease)}</strong>
          </span>
          <span style={{ color: 'var(--danger)' }}>
            차감 합계: <strong>-{formatNumber(historySummary.totalDecrease)}</strong>
          </span>
        </div>
      </div>

      {filteredHistories.length === 0 ? (
        <EmptyState message="조건에 해당하는 수불 이력이 없습니다." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>일시</th>
                <th>유형</th>
                <th>품목</th>
                <th>거래처</th>
                <th className="text-right">변동 전</th>
                <th className="text-right">변동량</th>
                <th className="text-right">변동 후</th>
                <th>비고</th>
              </tr>
            </thead>
            <tbody>
              {filteredHistories.map((h) => (
                <tr key={h.id}>
                  <td>{formatDateTime(h.createdAt)}</td>
                  <td>
                    <StatusBadge variant={transactionTypeVariant(h.transactionType)}>
                      {h.transactionTypeDescription}
                    </StatusBadge>
                  </td>
                  <td>
                    <span className="code-text" style={{ color: 'var(--text-muted)' }}>
                      {h.itemCode}
                    </span>{' '}
                    {h.itemName}
                  </td>
                  <td>{h.partnerName || '-'}</td>
                  <td className="text-right">{formatNumber(h.beforeQuantity)}</td>
                  <td
                    className="text-right tabular-nums"
                    style={{
                      fontWeight: 700,
                      color: h.changeQuantity >= 0 ? 'var(--success)' : 'var(--danger)',
                    }}
                  >
                    {h.changeQuantity >= 0 ? '+' : ''}
                    {formatNumber(h.changeQuantity)} {h.unit}
                  </td>
                  <td className="text-right" style={{ fontWeight: 700 }}>
                    {formatNumber(h.afterQuantity)} {h.unit}
                  </td>
                  <td>{h.remark || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
