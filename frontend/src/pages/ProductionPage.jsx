import { useCallback, useEffect, useState } from 'react';
import { bomApi, inventoryApi, itemApi, productionApi } from '../api/endpoints';
import ProductionResultHistoryCard from '../components/production/ProductionResultHistoryCard';
import ProductionResultPanel from '../components/production/ProductionResultPanel';
import WorkOrderCreateCard from '../components/production/WorkOrderCreateCard';
import WorkOrderTableCard from '../components/production/WorkOrderTableCard';
import ConfirmModal from '../components/ui/ConfirmModal';
import PauseWorkOrderModal from '../components/ui/PauseWorkOrderModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateTime, formatNumber, notifyDataChanged } from '../utils/format';

export default function ProductionPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [workOrders, setWorkOrders] = useState([]);
  const [results, setResults] = useState([]);
  const [finishedItems, setFinishedItems] = useState([]);
  const [filterStatus, setFilterStatus] = useState('');

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [selectedOrderBoms, setSelectedOrderBoms] = useState([]);
  const [inventoryByItemId, setInventoryByItemId] = useState({});
  const [bomPreviewLoading, setBomPreviewLoading] = useState(false);

  const [resultForm, setResultForm] = useState({
    goodQuantity: '',
    defectQuantity: '0',
    workerName: '',
    remark: '',
  });

  const [pendingStatusChange, setPendingStatusChange] = useState(null);
  const [pausingOrder, setPausingOrder] = useState(null);
  const [pendingResultSubmit, setPendingResultSubmit] = useState(null);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadFinishedItems = useCallback(async () => {
    const res = await itemApi.list({ itemType: 'FINISHED_GOOD', active: true });
    setFinishedItems(res.data || []);
  }, []);

  const loadWorkOrders = useCallback(
    async (statusValue = filterStatus) => {
      const res = await productionApi.listWorkOrders({
        status: statusValue || undefined,
      });
      setWorkOrders(res.data || []);
    },
    [filterStatus]
  );

  const loadResults = useCallback(async () => {
    const res = await productionApi.listAllResults();
    setResults(res.data || []);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([loadFinishedItems(), loadWorkOrders(), loadResults()]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [loadFinishedItems, loadWorkOrders, loadResults, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    loadWorkOrders(filterStatus).catch((err) => toast.error(err.message));
  }, [filterStatus, loadWorkOrders, toast]);

  // 선택된 작업지시의 BOM + 원재료 현재고 미리보기 로드
  const loadBomPreviewData = useCallback(
    async (order) => {
      if (!order) {
        setSelectedOrderBoms([]);
        return;
      }
      setBomPreviewLoading(true);
      try {
        const [bomRes, invRes] = await Promise.all([
          bomApi.list(order.itemId),
          inventoryApi.list({ itemType: 'RAW_MATERIAL' }),
        ]);
        setSelectedOrderBoms(bomRes.data || []);
        const map = {};
        (invRes.data || []).forEach((inv) => {
          map[inv.itemId] = inv.quantity;
        });
        setInventoryByItemId(map);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setBomPreviewLoading(false);
      }
    },
    [toast]
  );

  function selectOrderForResult(order) {
    setSelectedOrder(order);
    setResultForm((prev) => ({
      goodQuantity: '',
      defectQuantity: '0',
      workerName: prev.workerName,
      remark: '',
    }));
    loadBomPreviewData(order);
  }

  async function handleWorkOrderCreated() {
    await loadWorkOrders();
    notifyDataChanged();
  }

  async function executeStatusChange(order, nextStatus, reason) {
    setSubmitting(true);
    try {
      const res = await productionApi.updateWorkOrderStatus(order.id, nextStatus, reason);
      toast.success(res.message || '작업지시 상태가 변경되었습니다.');
      if (selectedOrder && selectedOrder.id === order.id) {
        if (nextStatus === 'PAUSED' || nextStatus === 'COMPLETED' || nextStatus === 'CANCELED') {
          setSelectedOrder(null);
        } else {
          setSelectedOrder(res.data);
        }
      }
      setPendingStatusChange(null);
      setPausingOrder(null);
      await loadWorkOrders();
      notifyDataChanged();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function requestStatusChange(order, nextStatus) {
    if (nextStatus === 'PAUSED') {
      setPausingOrder(order);
    } else if (
      nextStatus === 'COMPLETED' ||
      nextStatus === 'CANCELED' ||
      (order.status === 'PAUSED' && nextStatus === 'IN_PROGRESS')
    ) {
      setPendingStatusChange({ order, nextStatus });
    } else {
      executeStatusChange(order, nextStatus);
    }
  }

  async function executeRecordResult() {
    if (!pendingResultSubmit) return;
    setSubmitting(true);
    try {
      const res = await productionApi.recordResult(pendingResultSubmit.order.id, {
        goodQuantity: pendingResultSubmit.goodQuantity,
        defectQuantity: pendingResultSubmit.defectQuantity,
        workerName: pendingResultSubmit.workerName,
        remark: pendingResultSubmit.remark,
      });
      toast.success(res.message || '생산실적이 등록되고 재고가 반영되었습니다.');
      setPendingResultSubmit(null);
      setResultForm((prev) => ({
        goodQuantity: '',
        defectQuantity: '0',
        workerName: prev.workerName,
        remark: '',
      }));

      const [ordersRes] = await Promise.all([
        productionApi.listWorkOrders({ status: filterStatus || undefined }),
        loadResults(),
      ]);
      const updatedOrders = ordersRes.data || [];
      setWorkOrders(updatedOrders);
      notifyDataChanged();

      if (res.data?.workOrderStatus === 'COMPLETED') {
        setSelectedOrder(null);
      } else {
        const refreshedOrder = updatedOrders.find((wo) => wo.id === pendingResultSubmit.order.id);
        if (refreshedOrder) {
          setSelectedOrder(refreshedOrder);
          loadBomPreviewData(refreshedOrder);
        }
      }
    } catch (err) {
      setPendingResultSubmit(null);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      {isAdmin ? (
        <WorkOrderCreateCard
          finishedItems={finishedItems}
          onCreated={handleWorkOrderCreated}
        />
      ) : (
        <div className="role-notice-banner">
          <span>신규 작업지시 발행은 관리자 권한이 필요합니다. 작업 시작·일시정지·재개·생산실적 등록은 아래 목록에서 바로 처리할 수 있습니다.</span>
        </div>
      )}

      <ProductionResultPanel
        selectedOrder={selectedOrder}
        bomItems={selectedOrderBoms}
        inventoryByItemId={inventoryByItemId}
        bomPreviewLoading={bomPreviewLoading}
        resultForm={resultForm}
        onChangeResultForm={setResultForm}
        submitting={submitting}
        onRequestSubmit={setPendingResultSubmit}
        onClose={() => setSelectedOrder(null)}
      />

      <WorkOrderTableCard
        workOrders={workOrders}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
        loading={loading}
        onRefresh={loadAll}
        onSelectForResult={selectOrderForResult}
        onRequestStatusChange={requestStatusChange}
      />

      <ProductionResultHistoryCard results={results} />

      {/* 작업지시 재개/완료/취소 확인 모달 */}
      <ConfirmModal
        open={Boolean(pendingStatusChange)}
        title={
          pendingStatusChange?.nextStatus === 'IN_PROGRESS'
            ? '작업지시 재개 확인'
            : pendingStatusChange?.nextStatus === 'COMPLETED'
            ? '작업지시 완료 확인'
            : '작업지시 취소 확인'
        }
        message={
          pendingStatusChange?.nextStatus === 'IN_PROGRESS'
            ? '일시정지된 작업지시를 작업중(IN_PROGRESS) 상태로 재개하시겠습니까?'
            : pendingStatusChange?.nextStatus === 'COMPLETED'
            ? '이 작업지시를 완료 상태로 마감하시겠습니까?'
            : '이 작업지시를 취소하시겠습니까?'
        }
        details={
          pendingStatusChange
            ? pendingStatusChange.nextStatus === 'IN_PROGRESS'
              ? [
                  `작업지시: ${pendingStatusChange.order.orderNumber} (${pendingStatusChange.order.itemName})`,
                  ...(pendingStatusChange.order.pauseReason
                    ? [`일시정지 사유: ${pendingStatusChange.order.pauseReason}`]
                    : []),
                  ...(pendingStatusChange.order.pausedAt
                    ? [`일시정지 시각: ${formatDateTime(pendingStatusChange.order.pausedAt)}`]
                    : []),
                  '재개 즉시 생산실적 등록이 다시 가능해지며, 일시정지 사유는 해제됩니다.',
                ]
              : [
                  `작업지시: ${pendingStatusChange.order.orderNumber} (${pendingStatusChange.order.itemName})`,
                  `현재 누적 양품: ${formatNumber(
                    pendingStatusChange.order.producedGoodQuantity
                  )} / 목표 ${formatNumber(pendingStatusChange.order.targetQuantity)} ${
                    pendingStatusChange.order.unit
                  }`,
                  '완료 또는 취소된 작업지시는 다시 되돌리거나 추가 실적을 등록할 수 없습니다.',
                ]
            : []
        }
        confirmLabel={
          pendingStatusChange?.nextStatus === 'IN_PROGRESS'
            ? '작업 재개'
            : pendingStatusChange?.nextStatus === 'COMPLETED'
            ? '작업 완료 처리'
            : '작업 취소'
        }
        tone={
          pendingStatusChange?.nextStatus === 'IN_PROGRESS'
            ? 'primary'
            : pendingStatusChange?.nextStatus === 'COMPLETED'
            ? 'warning'
            : 'danger'
        }
        loading={submitting}
        onConfirm={() =>
          pendingStatusChange &&
          executeStatusChange(pendingStatusChange.order, pendingStatusChange.nextStatus)
        }
        onCancel={() => setPendingStatusChange(null)}
      />

      {/* 작업지시 일시정지 사유 선택/입력 모달 */}
      <PauseWorkOrderModal
        order={pausingOrder}
        loading={submitting}
        onConfirm={(reason) =>
          pausingOrder && executeStatusChange(pausingOrder, 'PAUSED', reason)
        }
        onCancel={() => setPausingOrder(null)}
      />

      {/* 생산실적 등록 및 재고 반영 확인 모달 */}
      <ConfirmModal
        open={Boolean(pendingResultSubmit)}
        title="생산실적 등록 및 재고 반영 확인"
        message="아래 내용으로 생산실적을 등록하고 원재료·완제품 재고를 반영하시겠습니까?"
        details={
          pendingResultSubmit
            ? [
                `작업지시: ${pendingResultSubmit.order.orderNumber} (${pendingResultSubmit.order.itemName})`,
                `양품 +${formatNumber(pendingResultSubmit.goodQuantity)} ${
                  pendingResultSubmit.order.unit
                } (완제품 재고 증가) / 불량 ${formatNumber(pendingResultSubmit.defectQuantity)} ${
                  pendingResultSubmit.order.unit
                }`,
                ...(pendingResultSubmit.bomRequirements.length > 0
                  ? pendingResultSubmit.bomRequirements.map(
                      (req) =>
                        `원재료 차감: ${req.rawMaterialName} -${formatNumber(req.needed)} ${
                          req.rawMaterialUnit
                        } (${
                          req.shortage
                            ? `재고 부족! 현재 ${formatNumber(req.available)}`
                            : `차감 후 ${formatNumber(req.remainingAfter)}`
                        })`
                    )
                  : ['등록된 BOM 없음: 원재료 차감 없이 완제품 재고만 증가합니다.']),
                ...(pendingResultSubmit.willAutoComplete
                  ? ['목표 수량 달성으로 작업지시가 자동 완료(COMPLETED) 처리됩니다.']
                  : []),
              ]
            : []
        }
        confirmLabel="실적 등록 실행"
        tone={pendingResultSubmit?.hasBomShortage ? 'danger' : 'success'}
        loading={submitting}
        onConfirm={executeRecordResult}
        onCancel={() => setPendingResultSubmit(null)}
      />
    </div>
  );
}
