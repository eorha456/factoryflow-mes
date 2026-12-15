import { useCallback, useEffect, useState } from 'react';
import { inventoryApi, itemApi, partnerApi } from '../api/endpoints';
import InventoryHistoryCard from '../components/inventory/InventoryHistoryCard';
import InventoryStockTableCard from '../components/inventory/InventoryStockTableCard';
import InventoryTransactionCard from '../components/inventory/InventoryTransactionCard';
import ConfirmModal from '../components/ui/ConfirmModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatNumber, notifyDataChanged } from '../utils/format';

export default function InventoryPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('inbound');

  useEffect(() => {
    if (!isAdmin && activeTab === 'adjust') {
      setActiveTab('inbound');
    }
  }, [isAdmin, activeTab]);
  const [inventories, setInventories] = useState([]);
  const [histories, setHistories] = useState([]);
  const [activeItems, setActiveItems] = useState([]);
  const [activePartners, setActivePartners] = useState([]);

  const [filterItemType, setFilterItemType] = useState('');
  const [belowSafetyOnly, setBelowSafetyOnly] = useState(false);

  const [historyItemId, setHistoryItemId] = useState('');
  const [historyTxType, setHistoryTxType] = useState('');

  const [txForm, setTxForm] = useState({
    itemId: '',
    partnerId: '',
    quantity: '',
    targetQuantity: '',
    remark: '',
  });
  const [pendingOutbound, setPendingOutbound] = useState(null);
  const [pendingAdjust, setPendingAdjust] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadMasterData = useCallback(async () => {
    const [itemRes, partnerRes] = await Promise.all([
      itemApi.list({ active: true }),
      partnerApi.list({ active: true }),
    ]);
    setActiveItems(itemRes.data || []);
    setActivePartners(partnerRes.data || []);
  }, []);

  const loadInventories = useCallback(async () => {
    const res = await inventoryApi.list({
      itemType: filterItemType || undefined,
      belowSafetyOnly: belowSafetyOnly ? true : undefined,
    });
    setInventories(res.data || []);
  }, [filterItemType, belowSafetyOnly]);

  const loadHistories = useCallback(async () => {
    const res = await inventoryApi.histories({
      itemId: historyItemId || undefined,
      transactionType: historyTxType || undefined,
    });
    setHistories(res.data || []);
  }, [historyItemId, historyTxType]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadMasterData(), loadInventories(), loadHistories()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [loadMasterData, loadInventories, loadHistories, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadInventories().catch((err) => toast.error(err.message));
  }, [loadInventories, toast]);

  useEffect(() => {
    loadHistories().catch((err) => toast.error(err.message));
  }, [loadHistories, toast]);

  function handleChange(e) {
    const { name, value } = e.target;
    setTxForm((prev) => ({ ...prev, [name]: value }));
  }

  async function executeAdjust(adjustData) {
    setSubmitting(true);
    try {
      const res = await inventoryApi.adjust({
        itemId: adjustData.itemId,
        targetQuantity: adjustData.targetQuantity,
        remark: adjustData.remark,
      });
      toast.success(res.message || '재고 조정이 완료되었습니다.');
      setPendingAdjust(null);
      setTxForm((prev) => ({
        ...prev,
        targetQuantity: '',
        remark: '',
      }));
      await Promise.all([loadInventories(), loadHistories()]);
      notifyDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function executeOutbound(outboundData) {
    setSubmitting(true);
    try {
      const res = await inventoryApi.outbound({
        itemId: outboundData.itemId,
        partnerId: outboundData.partnerId,
        quantity: outboundData.quantity,
        remark: outboundData.remark,
      });
      toast.success(res.message || '재고 출고가 완료되었습니다.');
      setPendingOutbound(null);
      setTxForm((prev) => ({
        ...prev,
        quantity: '',
        remark: '',
      }));
      await Promise.all([loadInventories(), loadHistories()]);
      notifyDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleTransaction(e) {
    e.preventDefault();

    if (activeTab === 'adjust') {
      const itemId = Number(txForm.itemId);
      const targetQuantity = Number(txForm.targetQuantity);
      const item = activeItems.find((i) => i.id === itemId);
      const currentInv = inventories.find((inv) => inv.itemId === itemId);
      const currentQty = currentInv ? currentInv.quantity : 0;
      setPendingAdjust({
        itemId,
        itemLabel: item ? `[${item.itemCode}] ${item.itemName}` : `품목 #${itemId}`,
        unit: item ? item.unit : '',
        currentQty,
        targetQuantity,
        delta: targetQuantity - currentQty,
        remark: txForm.remark.trim(),
      });
      return;
    }

    if (activeTab === 'outbound') {
      const itemId = Number(txForm.itemId);
      const partnerId = txForm.partnerId ? Number(txForm.partnerId) : null;
      const quantity = Number(txForm.quantity);
      const item = activeItems.find((i) => i.id === itemId);
      const partner = partnerId ? activePartners.find((p) => p.id === partnerId) : null;
      const currentInv = inventories.find((inv) => inv.itemId === itemId);
      const currentQty = currentInv ? currentInv.quantity : null;
      const safetyStock = item ? item.safetyStock : 0;
      const remainingAfter = currentQty !== null ? currentQty - quantity : null;
      setPendingOutbound({
        itemId,
        partnerId,
        itemLabel: item ? `[${item.itemCode}] ${item.itemName}` : `품목 #${itemId}`,
        partnerName: partner ? partner.partnerName : '',
        unit: item ? item.unit : '',
        quantity,
        currentQty,
        remainingAfter,
        safetyStock,
        willShortage: remainingAfter !== null && remainingAfter < 0,
        willFallBelowSafety:
          remainingAfter !== null && remainingAfter >= 0 && remainingAfter < safetyStock,
        remark: txForm.remark.trim(),
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await inventoryApi.inbound({
        itemId: Number(txForm.itemId),
        partnerId: txForm.partnerId ? Number(txForm.partnerId) : null,
        quantity: Number(txForm.quantity),
        remark: txForm.remark,
      });

      toast.success(res.message || '재고 입고가 완료되었습니다.');
      setTxForm((prev) => ({
        ...prev,
        quantity: '',
        remark: '',
      }));
      await Promise.all([loadInventories(), loadHistories()]);
      notifyDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <InventoryTransactionCard
        activeTab={activeTab}
        onTabChange={setActiveTab}
        isAdmin={isAdmin}
        txForm={txForm}
        onFormChange={handleChange}
        activeItems={activeItems}
        activePartners={activePartners}
        submitting={submitting}
        onSubmit={handleTransaction}
      />

      <InventoryStockTableCard
        inventories={inventories}
        filterItemType={filterItemType}
        onFilterItemTypeChange={setFilterItemType}
        belowSafetyOnly={belowSafetyOnly}
        onBelowSafetyOnlyChange={setBelowSafetyOnly}
        loading={loading}
        onRefresh={loadAll}
      />

      <InventoryHistoryCard
        histories={histories}
        activeItems={activeItems}
        historyItemId={historyItemId}
        onHistoryItemIdChange={setHistoryItemId}
        historyTxType={historyTxType}
        onHistoryTxTypeChange={setHistoryTxType}
      />

      {/* 재고 출고 확인 모달 */}
      <ConfirmModal
        open={Boolean(pendingOutbound)}
        title="재고 출고 확인"
        message="아래 내용으로 재고를 출고(차감)하시겠습니까?"
        details={
          pendingOutbound
            ? [
                `대상 품목: ${pendingOutbound.itemLabel}`,
                ...(pendingOutbound.partnerName
                  ? [`납품/출고 거래처: ${pendingOutbound.partnerName}`]
                  : []),
                `출고 수량: -${formatNumber(pendingOutbound.quantity)} ${pendingOutbound.unit}`,
                ...(pendingOutbound.currentQty !== null
                  ? [
                      `예상 재고 변화: 현재고 ${formatNumber(pendingOutbound.currentQty)} ${
                        pendingOutbound.unit
                      } → 출고 후 ${formatNumber(pendingOutbound.remainingAfter)} ${
                        pendingOutbound.unit
                      }`,
                    ]
                  : []),
                ...(pendingOutbound.willShortage
                  ? ['주의: 현재고보다 출고 수량이 많아 서버에서 재고 부족 오류가 발생합니다.']
                  : []),
                ...(pendingOutbound.willFallBelowSafety
                  ? [
                      `주의: 출고 후 잔여 재고가 안전재고(${formatNumber(
                        pendingOutbound.safetyStock
                      )} ${pendingOutbound.unit}) 미만으로 내려갑니다.`,
                    ]
                  : []),
                ...(pendingOutbound.remark ? [`비고: ${pendingOutbound.remark}`] : []),
              ]
            : []
        }
        confirmLabel="출고 실행"
        tone={
          pendingOutbound?.willShortage || pendingOutbound?.willFallBelowSafety
            ? 'danger'
            : 'warning'
        }
        loading={submitting}
        onConfirm={() => pendingOutbound && executeOutbound(pendingOutbound)}
        onCancel={() => setPendingOutbound(null)}
      />

      <ConfirmModal
        open={Boolean(pendingAdjust)}
        title="재고 실사 조정 확인"
        message="현재 재고 수량을 실사 수량으로 직접 조정하시겠습니까?"
        details={
          pendingAdjust
            ? [
                `대상 품목: ${pendingAdjust.itemLabel}`,
                `현재고 ${formatNumber(pendingAdjust.currentQty)} ${pendingAdjust.unit} → 조정 후 ${formatNumber(
                  pendingAdjust.targetQuantity
                )} ${pendingAdjust.unit} (차이 ${pendingAdjust.delta >= 0 ? '+' : ''}${formatNumber(
                  pendingAdjust.delta
                )} ${pendingAdjust.unit})`,
                `조정 사유: ${pendingAdjust.remark}`,
              ]
            : []
        }
        confirmLabel="조정 반영"
        tone="warning"
        loading={submitting}
        onConfirm={() => pendingAdjust && executeAdjust(pendingAdjust)}
        onCancel={() => setPendingAdjust(null)}
      />
    </div>
  );
}
