package com.lgb.factoryflow.domain.dashboard.service;

import com.lgb.factoryflow.domain.dashboard.dto.DailyProductionTrendResponse;
import com.lgb.factoryflow.domain.dashboard.dto.DashboardSummaryResponse;
import com.lgb.factoryflow.domain.inventory.dto.InventoryResponse;
import com.lgb.factoryflow.domain.inventory.service.InventoryService;
import com.lgb.factoryflow.domain.production.dto.WorkOrderResponse;
import com.lgb.factoryflow.domain.production.entity.ProductionResult;
import com.lgb.factoryflow.domain.production.entity.WorkOrderStatus;
import com.lgb.factoryflow.domain.production.repository.ProductionResultRepository;
import com.lgb.factoryflow.domain.production.repository.WorkOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DashboardService {

    private static final int TREND_DAYS = 7;

    private final WorkOrderRepository workOrderRepository;
    private final ProductionResultRepository productionResultRepository;
    private final InventoryService inventoryService;

    public DashboardSummaryResponse getSummary(LocalDate date) {
        LocalDate baseDate = (date != null) ? date : LocalDate.now();
        LocalDate trendStartDate = baseDate.minusDays(TREND_DAYS - 1L);
        LocalDateTime trendStart = trendStartDate.atStartOfDay();
        LocalDateTime nextDayStart = baseDate.plusDays(1).atStartOfDay();

        long waitingCount = workOrderRepository.countByStatus(WorkOrderStatus.WAITING);
        List<WorkOrderResponse> inProgressWorkOrders = workOrderRepository
                .findByStatusOrderByIdDesc(WorkOrderStatus.IN_PROGRESS)
                .stream()
                .map(WorkOrderResponse::from)
                .toList();
        List<WorkOrderResponse> pausedWorkOrders = workOrderRepository
                .findByStatusOrderByIdDesc(WorkOrderStatus.PAUSED)
                .stream()
                .map(WorkOrderResponse::from)
                .toList();
        long completedCount = workOrderRepository.countByStatus(WorkOrderStatus.COMPLETED);

        List<ProductionResult> weeklyResults = productionResultRepository
                .findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByIdDesc(trendStart, nextDayStart);

        Map<LocalDate, DailyAccumulator> dailyMap = new LinkedHashMap<>();
        for (int i = 0; i < TREND_DAYS; i++) {
            dailyMap.put(trendStartDate.plusDays(i), new DailyAccumulator());
        }

        for (ProductionResult result : weeklyResults) {
            LocalDate resultDate = (result.getCreatedAt() != null)
                    ? result.getCreatedAt().toLocalDate()
                    : baseDate;
            DailyAccumulator acc = dailyMap.get(resultDate);
            if (acc != null) {
                acc.add(result.getGoodQuantity(), result.getDefectQuantity());
            }
        }

        List<DailyProductionTrendResponse> weeklyTrend = new ArrayList<>(TREND_DAYS);
        for (Map.Entry<LocalDate, DailyAccumulator> entry : dailyMap.entrySet()) {
            DailyAccumulator acc = entry.getValue();
            int total = acc.goodQuantity + acc.defectQuantity;
            weeklyTrend.add(DailyProductionTrendResponse.builder()
                    .date(entry.getKey())
                    .resultCount(acc.resultCount)
                    .goodQuantity(acc.goodQuantity)
                    .defectQuantity(acc.defectQuantity)
                    .totalQuantity(total)
                    .defectRate(calculateDefectRate(acc.defectQuantity, total))
                    .build());
        }

        DailyProductionTrendResponse baseDaySummary = weeklyTrend.get(weeklyTrend.size() - 1);
        List<InventoryResponse> belowSafetyStockItems = inventoryService.getInventories(null, true);

        return DashboardSummaryResponse.builder()
                .baseDate(baseDate)
                .waitingWorkOrderCount(waitingCount)
                .inProgressWorkOrderCount(inProgressWorkOrders.size())
                .pausedWorkOrderCount(pausedWorkOrders.size())
                .completedWorkOrderCount(completedCount)
                .todayResultCount(baseDaySummary.getResultCount())
                .todayGoodQuantity(baseDaySummary.getGoodQuantity())
                .todayDefectQuantity(baseDaySummary.getDefectQuantity())
                .todayTotalQuantity(baseDaySummary.getTotalQuantity())
                .todayDefectRate(baseDaySummary.getDefectRate())
                .belowSafetyStockCount(belowSafetyStockItems.size())
                .belowSafetyStockItems(belowSafetyStockItems)
                .inProgressWorkOrders(inProgressWorkOrders)
                .pausedWorkOrders(pausedWorkOrders)
                .weeklyTrend(weeklyTrend)
                .build();
    }

    private double calculateDefectRate(int defectQuantity, int totalQuantity) {
        if (totalQuantity <= 0) {
            return 0.0;
        }
        double rate = (defectQuantity * 100.0) / totalQuantity;
        return Math.round(rate * 10.0) / 10.0;
    }

    private static class DailyAccumulator {
        int resultCount;
        int goodQuantity;
        int defectQuantity;

        void add(int good, int defect) {
            this.resultCount++;
            this.goodQuantity += good;
            this.defectQuantity += defect;
        }
    }
}
