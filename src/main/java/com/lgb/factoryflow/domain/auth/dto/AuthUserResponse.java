package com.lgb.factoryflow.domain.auth.dto;

import com.lgb.factoryflow.domain.auth.entity.User;
import com.lgb.factoryflow.domain.auth.entity.UserRole;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AuthUserResponse {

    private final Long id;
    private final String username;
    private final String displayName;
    private final UserRole role;
    private final String roleDescription;

    public static AuthUserResponse from(User user) {
        return AuthUserResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .displayName(user.getDisplayName())
                .role(user.getRole())
                .roleDescription(user.getRole().getDescription())
                .build();
    }
}
