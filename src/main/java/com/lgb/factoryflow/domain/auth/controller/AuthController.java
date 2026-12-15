package com.lgb.factoryflow.domain.auth.controller;

import com.lgb.factoryflow.domain.auth.dto.AuthUserResponse;
import com.lgb.factoryflow.domain.auth.dto.LoginRequest;
import com.lgb.factoryflow.domain.auth.dto.LoginResponse;
import com.lgb.factoryflow.domain.auth.service.AuthService;
import com.lgb.factoryflow.global.response.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ApiResponse.success("로그인에 성공했습니다.", authService.login(request));
    }

    @GetMapping("/me")
    public ApiResponse<AuthUserResponse> getCurrentUser(Authentication authentication) {
        return ApiResponse.success(authService.getCurrentUser(authentication.getName()));
    }
}
