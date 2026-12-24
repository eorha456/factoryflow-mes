import { useMemo, useState } from 'react';
import StatusBadge, { workOrderStatusVariant } from '../StatusBadge';
import EmptyState from '../ui/EmptyState';
import { IconPause, IconPlay, IconRefresh } from '../ui/Icons';
import SearchSortBar from '../ui/SearchSortBar';
import { TableSkeleton } from '../ui/Skeleton';
import { formatDateTime, formatNumber } from '../../utils/format';

const SORT_OPTIONS = [
  { value: 'latest', label: '정렬: 최신 등록순' },
  { value: 'plannedAsc', label: '정렬: 작업 예정일순' },
  { value: 'progressAsc', label: '정렬: 진행률 낮은순' },
  { value: 'progressDesc', label: '정렬: 진행률 높은순' },
];

export default function WorkOrderTableCard({
  workOrders,
  filterStatus,
  onFilterStatusChange,
  loading,
  onRefresh,
  onSelectForResult,
  onRequestStatusChange,
}) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('latest');

  const filteredWorkOrders = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const list = keyword
      ? workOrders.filter(
          (wo) =>
            wo.orderNumber.toLowerCase().includes(keyword) ||
            wo.itemCode.toLowerCase().includes(keyword) ||
            wo.itemName.toLowerCase().includes(keyword)
        )
      : [...workOrders];

    switch (sortBy) {
      case 'plannedAsc':
        list.sort((a, b) => a.plannedDate.localeCompare(b.plannedDate));
        break;
      case 'progressAsc':
        list.sort((a, b) => a.progressRate - b.progressRate);
        break;
      case 'progressDesc':
        list.sort((a, b) => b.progressRate - a.progressRate);
        break;
      default:
        break;
    }
    return list;
  }, [workOrders, search, sortBy]);

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">
          작업지시 목록 ({filteredWorkOrders.length}
          {filteredWorkOrders.length !== workOrders.length ? ` / 전체 ${workOrders.length}` : ''}
          건)
        </h3>

        <SearchSortBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="지시번호·품목·완제품 검색"
          sortValue={sortBy}
          onSortChange={setSortBy}
          sortOptions={SORT_OPTIONS}
        >
          <select value={filterStatus} onChange={(e) => onFilterStatusChange(e.target.value)}>
            <option value="">전체 상태</option>
            <option value="WAITING">대기</option>
            <option value="IN_PROGRESS">작업중</option>
            <option value="PAUSED">일시정지</option>
            <option value="COMPLETED">완료</option>
            <option value="CANCELED">취소</option>
          </select>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onRefresh}
            disabled={loading}
          >
            <IconRefresh size={14} />
            <span>새로고침</span>
          </button>
        </SearchSortBar>
      </div>

      {loading ? (
        <TableSkeleton
          rows={6}
          label="작업지시 목록을 불러오는 중"
          columns={[
            { label: '지시번호', width: 98 },
            { label: '완제품', variant: 'double' },
            { label: '예정일', width: 88 },
            { label: '목표', width: 58, align: 'right' },
            { label: '누적 양품', width: 62, align: 'right' },
            { label: '누적 불량', width: 62, align: 'right' },
            { label: '진행률', variant: 'progress' },
            { label: '상태', variant: 'pill', width: 64 },
            { label: '작업 처리', variant: 'actions' },
          ]}
        />
      ) : filteredWorkOrders.length === 0 ? (
        <EmptyState message="조건에 해당하는 작업지시가 없습니다." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>지시번호</th>
                <th>완제품</th>
                <th>예정일</th>
                <th className="text-right">목표</th>
                <th className="text-right">누적 양품</th>
                <th className="text-right">누적 불량</th>
                <th>진행률</th>
                <th>상태</th>
                <th>작업 처리</th>
              </tr>
            </thead>
            <tbody>
              {filteredWorkOrders.map((wo) => {
                const canRecord = wo.status === 'WAITING' || wo.status === 'IN_PROGRESS';
                const isPaused = wo.status === 'PAUSED';
                const canCancel =
                  (wo.status === 'WAITING' || isPaused) &&
                  wo.producedGoodQuantity === 0 &&
                  wo.producedDefectQuantity === 0;
                return (
                  <tr key={wo.id} className={isPaused ? 'row-paused' : ''}>
                    <td className="code-text" style={{ fontWeight: 700 }}>{wo.orderNumber}</td>
                    <td>
                      <div>
                        <span className="code-text" style={{ color: 'var(--text-muted)' }}>
                          {wo.itemCode}
                        </span>{' '}
                        {wo.itemName}
                      </div>
                      {isPaused && wo.pauseReason && (
                        <div className="pause-meta">
                          사유: {wo.pauseReason}
                          {wo.pausedAt ? ` · ${formatDateTime(wo.pausedAt)}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="tabular-nums">{wo.plannedDate}</td>
                    <td className="text-right tabular-nums">
                      {formatNumber(wo.targetQuantity)} {wo.unit}
                    </td>
                    <td className="text-right tabular-nums" style={{ fontWeight: 700, color: 'var(--success)' }}>
                      {formatNumber(wo.producedGoodQuantity)}
                    </td>
                    <td
                      className="text-right tabular-nums"
                      style={{ color: wo.producedDefectQuantity > 0 ? 'var(--danger)' : 'var(--text-subtle)' }}
                    >
                      {formatNumber(wo.producedDefectQuantity)}
                    </td>
                    <td>
                      <div className="progress-wrap">
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: `${Math.min(wo.progressRate, 100)}%` }}
                          />
                        </div>
                        <span className="tabular-nums">{wo.progressRate.toFixed(1)}%</span>
                      </div>
                    </td>
                    <td>
                      <StatusBadge variant={workOrderStatusVariant(wo.status)}>
                        {isPaused && <IconPause size={12} />}
                        {wo.statusDescription}
                      </StatusBadge>
                    </td>
                    <td>
                      <div className="inline-actions">
                        {canRecord && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onSelectForResult(wo)}
                          >
                            실적 등록
                          </button>
                        )}
                        {wo.status === 'WAITING' && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onRequestStatusChange(wo, 'IN_PROGRESS')}
                          >
                            시작
                          </button>
                        )}
                        {wo.status === 'IN_PROGRESS' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => onRequestStatusChange(wo, 'PAUSED')}
                            >
                              <IconPause size={13} />
                              <span>일시정지</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onRequestStatusChange(wo, 'COMPLETED')}
                            >
                              완료
                            </button>
                          </>
                        )}
                        {isPaused && (
                          <>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => onRequestStatusChange(wo, 'IN_PROGRESS')}
                            >
                              <IconPlay size={13} />
                              <span>작업 재개</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => onRequestStatusChange(wo, 'COMPLETED')}
                            >
                              완료
                            </button>
                          </>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => onRequestStatusChange(wo, 'CANCELED')}
                          >
                            취소
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
