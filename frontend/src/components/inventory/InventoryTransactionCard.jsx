export default function InventoryTransactionCard({
  activeTab,
  onTabChange,
  isAdmin = false,
  txForm,
  onFormChange,
  activeItems,
  activePartners,
  submitting,
  onSubmit,
}) {
  return (
    <div className="card">
      <div className="card-header">
        <h3 className="card-title">재고 입출고 · 수량 조정</h3>
      </div>

      <div className="tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'inbound' ? 'active' : ''}`}
          onClick={() => onTabChange('inbound')}
        >
          입고 (+)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'outbound' ? 'active' : ''}`}
          onClick={() => onTabChange('outbound')}
        >
          출고 (-)
        </button>
        {isAdmin && (
          <button
            type="button"
            className={`tab-btn ${activeTab === 'adjust' ? 'active' : ''}`}
            onClick={() => onTabChange('adjust')}
          >
            재고 조정 (실사)
          </button>
        )}
      </div>

      <form className="form-grid" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="inv-item">품목 *</label>
          <select
            id="inv-item"
            name="itemId"
            value={txForm.itemId}
            onChange={onFormChange}
            required
          >
            <option value="">품목 선택</option>
            {activeItems.map((item) => (
              <option key={item.id} value={item.id}>
                [{item.itemCode}] {item.itemName} ({item.itemTypeDescription})
              </option>
            ))}
          </select>
        </div>

        {activeTab !== 'adjust' ? (
          <>
            <div className="field">
              <label htmlFor="inv-partner">거래처 (선택)</label>
              <select
                id="inv-partner"
                name="partnerId"
                value={txForm.partnerId}
                onChange={onFormChange}
              >
                <option value="">거래처 미지정</option>
                {activePartners.map((p) => (
                  <option key={p.id} value={p.id}>
                    [{p.partnerCode}] {p.partnerName} ({p.partnerTypeDescription})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="inv-qty">
                {activeTab === 'inbound' ? '입고 수량 *' : '출고 수량 *'}
              </label>
              <input
                id="inv-qty"
                name="quantity"
                type="number"
                min="1"
                value={txForm.quantity}
                onChange={onFormChange}
                required
              />
            </div>
          </>
        ) : (
          <div className="field">
            <label htmlFor="inv-target">조정 후 실사 수량 *</label>
            <input
              id="inv-target"
              name="targetQuantity"
              type="number"
              min="0"
              value={txForm.targetQuantity}
              onChange={onFormChange}
              required
            />
          </div>
        )}

        <div className="field">
          <label htmlFor="inv-remark">
            {activeTab === 'adjust' ? '조정 사유 (필수) *' : '비고'}
          </label>
          <input
            id="inv-remark"
            name="remark"
            value={txForm.remark}
            onChange={onFormChange}
            placeholder={
              activeTab === 'adjust' ? '예: 월말 재고 실사 반영' : '예: 원단 정기 입고'
            }
            required={activeTab === 'adjust'}
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? '처리 중...'
              : activeTab === 'inbound'
              ? '입고 등록'
              : activeTab === 'outbound'
              ? '출고 등록'
              : '재고 조정 확인'}
          </button>
        </div>
      </form>
    </div>
  );
}
