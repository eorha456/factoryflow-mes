import { useMemo, useState } from 'react';
import StatusBadge from '../StatusBadge';
import EmptyState from '../ui/EmptyState';
import { IconDownload, IconRefresh } from '../ui/Icons';
import SearchSortBar from '../ui/SearchSortBar';
import { TableSkeleton } from '../ui/Skeleton';
import { useToast } from '../../context/ToastContext';
import { downloadCsv } from '../../utils/csv';
import { formatDateTime, formatNumber, getTodayIso } from '../../utils/format';

const SORT_OPTIONS = [
  { value: 'shortageFirst', label: '정렬: 안전재고 부족 우선' },
  { value: 'qtyAsc', label: '정렬: 현재고 적은순' },
  { value: 'qtyDesc', label: '정렬: 현재고 많은순' },
  { value: 'codeAsc', label: '정렬: 품목코드순' },
];

export default function InventoryStockTableCard({
  inventories,
  filterItemType,
  onFilterItemTypeChange,
  belowSafetyOnly,
  onBelowSafetyOnlyChange,
  loading,
  onRefresh,
}) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('shortageFirst');

  const filteredInventories = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const list = keyword
      ? inventories.filter(
          (inv) =>
            inv.itemCode.toLowerCase().includes(keyword) ||
            inv.itemName.toLowerCase().includes(keyword) ||
            (inv.spec && inv.spec.toLowerCase().includes(keyword))
        )
      : [...inventories];

    switch (sortBy) {
      case 'shortageFirst':
        list.sort((a, b) => {
          const aAlert = a.active && a.belowSafetyStock ? 0 : 1;
          const bAlert = b.active && b.belowSafetyStock ? 0 : 1;
          if (aAlert !== bAlert) return aAlert - bAlert;
          return a.quantity - b.quantity;
        });
        break;
      case 'qtyAsc':
        list.sort((a, b) => a.quantity - b.quantity);
        break;
      case 'qtyDesc':
        list.sort((a, b) => b.quantity - a.quantity);
        break;
      case 'codeAsc':
        list.sort((a, b) => a.itemCode.localeCompare(b.itemCode));
        break;
      default:
        break;
    }
    return list;
  }, [inventories, search, sortBy]);

  function handleDownloadCsv() {
    downloadCsv({
      filename: `factoryflow-inventories-${getTodayIso()}.csv`,
      headers: [
        '품목코드',
        '품목명',
        '구분',
        '규격',
        '현재고',
        '안전재고',
        '단위',
        '재고상태',
        '최근변동',
      ],
      rows: filteredInventories.map((inv) => [
        inv.itemCode,
        inv.itemName,
        inv.itemTypeDescription,
        inv.spec || '',
        inv.quantity,
        inv.safetyStock,
        inv.unit,
        !inv.active ? '비활성' : inv.belowSafetyStock ? '안전재고 미만' : '정상',
        formatDateTime(inv.updatedAt),
      ]),
    });
    toast.success(`현재고 현황 ${filteredInventories.length}건을 CSV로 다운로드했습니다.`);
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">
          현재고 현황 ({filteredInventories.length}
          {filteredInventories.length !== inventories.length
            ? ` / 전체 ${inventories.length}`
            : ''}
          건)
        </h3>

        <SearchSortBar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="품목코드·품목명·규격 검색"
          sortValue={sortBy}
          onSortChange={setSortBy}
          sortOptions={SORT_OPTIONS}
        >
          <select value={filterItemType} onChange={(e) => onFilterItemTypeChange(e.target.value)}>
            <option value="">전체 구분</option>
            <option value="RAW_MATERIAL">원재료</option>
            <option value="FINISHED_GOOD">완제품</option>
          </select>
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={belowSafetyOnly}
              onChange={(e) => onBelowSafetyOnlyChange(e.target.checked)}
            />
            안전재고 미만만
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={filteredInventories.length === 0}
            onClick={handleDownloadCsv}
          >
            <IconDownload size={14} />
            <span>CSV 다운로드</span>
          </button>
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
          rows={7}
          label="현재고 정보를 불러오는 중"
          columns={[
            { label: '품목코드', width: 92 },
            { label: '품목명', width: '76%' },
            { label: '구분', variant: 'pill', width: 64 },
            { label: '규격', width: '64%' },
            { label: '현재고', width: 68, align: 'right' },
            { label: '안전재고', width: 68, align: 'right' },
            { label: '재고 상태', variant: 'pill', width: 68 },
            { label: '최근 변동', width: 112 },
          ]}
        />
      ) : filteredInventories.length === 0 ? (
        <EmptyState message="조건에 해당하는 재고 정보가 없습니다." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>품목코드</th>
                <th>품목명</th>
                <th>구분</th>
                <th>규격</th>
                <th className="text-right">현재고</th>
                <th className="text-right">안전재고</th>
                <th>재고 상태</th>
                <th>최근 변동</th>
              </tr>
            </thead>
            <tbody>
              {filteredInventories.map((inv) => (
                <tr
                  key={inv.itemId}
                  className={
                    !inv.active
                      ? 'row-inactive'
                      : inv.belowSafetyStock
                      ? 'row-warning'
                      : ''
                  }
                >
                  <td className="code-text" style={{ fontWeight: 700 }}>{inv.itemCode}</td>
                  <td style={{ fontWeight: 600 }}>{inv.itemName}</td>
                  <td>
                    <StatusBadge variant={inv.itemType === 'RAW_MATERIAL' ? 'warning' : 'info'}>
                      {inv.itemTypeDescription}
                    </StatusBadge>
                  </td>
                  <td>{inv.spec || '-'}</td>
                  <td
                    className="text-right tabular-nums"
                    style={{
                      fontWeight: 700,
                      color: inv.belowSafetyStock && inv.active ? 'var(--danger)' : 'var(--text)',
                    }}
                  >
                    {formatNumber(inv.quantity)} {inv.unit}
                  </td>
                  <td className="text-right tabular-nums">
                    {formatNumber(inv.safetyStock)} {inv.unit}
                  </td>
                  <td>
                    {!inv.active ? (
                      <StatusBadge variant="neutral">비활성</StatusBadge>
                    ) : inv.belowSafetyStock ? (
                      <StatusBadge variant="danger">안전재고 미만</StatusBadge>
                    ) : (
                      <StatusBadge variant="success">정상</StatusBadge>
                    )}
                  </td>
                  <td className="tabular-nums">{formatDateTime(inv.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
