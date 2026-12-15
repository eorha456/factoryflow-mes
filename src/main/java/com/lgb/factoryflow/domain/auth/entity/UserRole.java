package com.lgb.factoryflow.domain.auth.entity;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

@Getter
@RequiredArgsConstructor
public enum UserRole {
    ADMIN("관리자"),
    WORKER("현장 작업자");

    private final String description;
}
