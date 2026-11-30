import { useState } from 'react';
import { productionApi } from '../../api/endpoints';
import { useToast } from '../../context/ToastContext';
import { getTodayIso } from '../../utils/format';

function createInitialOrderForm() {
  return {
    orderNumber: '',
    itemId: '',
    targetQuantity: '',
    plannedDate: getTodayIso(),
    remark: '',
  };
}

export default function WorkOrderCreateCard({ finishedItems, onCreated }) {
  const toast = useToast();
  const [orderForm, setOrderForm] = useState(createInitialOrderForm);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await productionApi.createWorkOrder({
        orderNumber: orderForm.orderNumber.trim() || null,
        itemId: Number(orderForm.itemId),
        targetQuantity: Number(orderForm.targetQuantity),
        plannedDate: orderForm.plannedDate,
        remark: orderForm.remark,
      });
      toast.success(res.message || '작업지시가 등록되었습니다.');
      setOrderForm(createInitialOrderForm());
      await onCreated();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">신규 작업지시 등록</h3>
      </div>

      <form className="form-grid" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="wo-number">지시번호 (비우면 자동생성)</label>
          <input
            id="wo-number"
            value={orderForm.orderNumber}
            onChange={(e) => setOrderForm((p) => ({ ...p, orderNumber: e.target.value }))}
            placeholder="예: WO-20261127-001"
          />
        </div>

        <div className="field">
          <label htmlFor="wo-item">생산 완제품 *</label>
          <select
            id="wo-item"
            value={orderForm.itemId}
            onChange={(e) => setOrderForm((p) => ({ ...p, itemId: e.target.value }))}
            required
          >
            <option value="">완제품 선택</option>
            {finishedItems.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.itemCode}] {item.itemName} ({item.unit})
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="wo-target">목표 수량 *</label>
          <input
            id="wo-target"
            type="number"
            min="1"
            value={orderForm.targetQuantity}
            onChange={(e) => setOrderForm((p) => ({ ...p, targetQuantity: e.target.value }))}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="wo-date">작업 예정일 *</label>
          <input
            id="wo-date"
            type="date"
            value={orderForm.plannedDate}
            onChange={(e) => setOrderForm((p) => ({ ...p, plannedDate: e.target.value }))}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="wo-remark">비고</label>
          <input
            id="wo-remark"
            value={orderForm.remark}
            onChange={(e) => setOrderForm((p) => ({ ...p, remark: e.target.value }))}
            placeholder="예: 오후 긴급 납품분"
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? '등록 중...' : '작업지시 등록'}
          </button>
        </div>
      </form>
    </div>
  );
}
