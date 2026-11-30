package com.lgb.factoryflow.domain.dashboard.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDate;

@Getter
@Builder
public class DailyProductionTrendResponse {

    private final LocalDate date;
    private final int resultCount;
    private final int goodQuantity;
    private final int defectQuantity;
    private final int totalQuantity;
    private final double defectRate;
}
