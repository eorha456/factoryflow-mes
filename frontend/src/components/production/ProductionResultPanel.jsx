import { useMemo } from 'react';
import StatusBadge from '../StatusBadge';
import { IconAlert, IconCheckCircle } from '../ui/Icons';
import { useToast } from '../../context/ToastContext';
import { formatNumber } from '../../utils/format';

export default function ProductionResultPanel({
  selectedOrder,
  bomItems,
  inventoryByItemId,
  bomPreviewLoading,
  resultForm,
  onChangeResultForm,
  submitting,
  onRequestSubmit,
  onClose,
}) {
  const toast = useToast();

  const goodInput = Math.max(0, Number(resultForm.goodQuantity) || 0);
  const defectInput = Math.max(0, Number(resultForm.defectQuantity) || 0);
  const totalInput = goodInput + defectInput;
  const remainingTarget = selectedOrder
    ? Math.max(0, selectedOrder.targetQuantity - selectedOrder.producedGoodQuantity)
    : 0;

  const bomRequirements = useMemo(() => {
    return bomItems.map((bom) => {
      const needed = bom.requiredQuantity * totalInput;
      const available = inventoryByItemId[bom.rawMaterialId] ?? 0;
      const remainingAfter = available - needed;
      return {
        ...bom,
        needed,
        available,
        remainingAfter,
        shortage: needed > available,
      };
    });
  }, [bomItems, inventoryByItemId, totalInput]);

  const hasBomShortage = bomRequirements.some((item) => item.shortage);

  if (!selectedOrder) {
    return null;
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (totalInput <= 0) {
      toast.warning('양품 수량과 불량 수량의 합은 1 이상이어야 합니다.');
      return;
    }
    onRequestSubmit({
      order: selectedOrder,
      goodQuantity: goodInput,
      defectQuantity: defectInput,
      workerName: resultForm.workerName,
      remark: resultForm.remark,
      willAutoComplete: selectedOrder.producedGoodQuantity + goodInput >= selectedOrder.targetQuantity,
      bomRequirements,
      hasBomShortage,
    });
  }

  return (
    <div className="card" style={{ borderColor: '#60a5fa', backgroundColor: '#f8fbff' }}>
      <div className="card-header">
        <div>
          <h3 className="card-title">
            생산실적 등록 — {selectedOrder.orderNumber} ({selectedOrder.itemName})
          </h3>
          <div className="meta-text" style={{ marginTop: 4 }}>
            목표 {formatNumber(selectedOrder.targetQuantity)} {selectedOrder.unit} · 누적 양품{' '}
            {formatNumber(selectedOrder.producedGoodQuantity)} {selectedOrder.unit} ·{' '}
            <strong>
              잔여 목표 {formatNumber(remainingTarget)} {selectedOrder.unit}
            </strong>
          </div>
        </div>
        <div className="inline-actions">
          {remainingTarget > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                onChangeResultForm((prev) => ({
                  ...prev,
                  goodQuantity: String(remainingTarget),
                }))
              }
            >
              잔여 수량({formatNumber(remainingTarget)}) 채우기
            </button>
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            닫기
          </button>
        </div>
      </div>

      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="res-good">양품 수량 *</label>
          <input
            id="res-good"
            type="number"
            min="0"
            value={resultForm.goodQuantity}
            onChange={(e) => onChangeResultForm((p) => ({ ...p, goodQuantity: e.target.value }))}
            placeholder={`예: ${remainingTarget || 10}`}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="res-defect">불량 수량 *</label>
          <input
            id="res-defect"
            type="number"
            min="0"
            value={resultForm.defectQuantity}
            onChange={(e) => onChangeResultForm((p) => ({ ...p, defectQuantity: e.target.value }))}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="res-worker">작업자명</label>
          <input
            id="res-worker"
            value={resultForm.workerName}
            onChange={(e) => onChangeResultForm((p) => ({ ...p, workerName: e.target.value }))}
            placeholder="예: 김작업"
          />
        </div>

        <div className="field">
          <label htmlFor="res-remark">비고</label>
          <input
            id="res-remark"
            value={resultForm.remark}
            onChange={(e) => onChangeResultForm((p) => ({ ...p, remark: e.target.value }))}
            placeholder="예: 1차 생산 완료"
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-success" disabled={submitting}>
            실적 등록 확인
          </button>
        </div>
      </form>

      {/* BOM 원재료 예상 소모량 실시간 미리보기 */}
      <div className="bom-preview-box">
        <div className="bom-preview-header">
          <span className="bom-preview-title">
            BOM 원재료 예상 소모량 미리보기 (총 생산 {formatNumber(totalInput)}{' '}
            {selectedOrder.unit} 기준)
          </span>
          {bomPreviewLoading ? (
            <span className="meta-text">BOM 및 재고 조회 중...</span>
          ) : bomItems.length === 0 ? (
            <StatusBadge variant="neutral">등록된 BOM 없음 (완제품만 증가)</StatusBadge>
          ) : hasBomShortage ? (
            <StatusBadge variant="danger">
              <IconAlert size={13} /> 원재료 재고 부족 (등록 불가 예상)
            </StatusBadge>
          ) : (
            <StatusBadge variant="success">
              <IconCheckCircle size={13} /> 원재료 재고 충분
            </StatusBadge>
          )}
        </div>

        {bomItems.length > 0 && (
          <div className="bom-preview-list">
            {bomRequirements.map((req) => (
              <div
                key={req.id}
                className={`bom-preview-item ${req.shortage ? 'shortage' : ''}`}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>
                    [{req.rawMaterialCode}] {req.rawMaterialName}
                  </div>
                  <div className="meta-text">
                    단위 소요 {req.requiredQuantity} {req.rawMaterialUnit} · 현재고{' '}
                    {formatNumber(req.available)} {req.rawMaterialUnit}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    style={{
                      fontWeight: 800,
                      color: req.shortage ? '#b91c1c' : '#0f172a',
                    }}
                  >
                    -{formatNumber(req.needed)} {req.rawMaterialUnit}
                  </div>
                  <div
                    className="meta-text"
                    style={{
                      color: req.shortage ? '#b91c1c' : '#15803d',
                      fontWeight: 700,
                    }}
                  >
                    {req.shortage
                      ? `부족 ${formatNumber(Math.abs(req.remainingAfter))} ${req.rawMaterialUnit}`
                      : `잔여 ${formatNumber(req.remainingAfter)} ${req.rawMaterialUnit}`}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
