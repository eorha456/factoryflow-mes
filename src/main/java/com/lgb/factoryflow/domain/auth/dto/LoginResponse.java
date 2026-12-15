package com.lgb.factoryflow.domain.auth.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class LoginResponse {

    private final String accessToken;
    private final String tokenType;
    private final long expiresInSeconds;
    private final AuthUserResponse user;
}
