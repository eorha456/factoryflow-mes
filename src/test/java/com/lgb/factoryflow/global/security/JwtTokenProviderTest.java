package com.lgb.factoryflow.global.security;

import com.lgb.factoryflow.domain.auth.entity.User;
import com.lgb.factoryflow.domain.auth.entity.UserRole;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenProviderTest {

    private static final String TEST_SECRET = "factoryflow-unit-test-secret-key-at-least-32-bytes";
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @DisplayName("유효한 사용자 정보로 발급한 JWT를 정상 검증하고 사용자명과 역할을 복원한다")
    void createAndValidateTokenSuccess() {
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-15T00:00:00Z"), ZoneOffset.UTC);
        JwtTokenProvider provider = new JwtTokenProvider(objectMapper, TEST_SECRET, 60, fixedClock);

        User admin = User.builder()
                .username("admin")
                .passwordHash("hashed")
                .displayName("생산 관리자")
                .role(UserRole.ADMIN)
                .active(true)
                .build();

        String token = provider.createToken(admin);
        Optional<JwtTokenProvider.TokenPrincipal> parsed = provider.parseAndValidate(token);

        assertThat(parsed).isPresent();
        assertThat(parsed.get().username()).isEqualTo("admin");
        assertThat(parsed.get().role()).isEqualTo(UserRole.ADMIN);
    }

    @Test
    @DisplayName("서명이 변조된 JWT는 검증에 실패한다")
    void tamperedTokenIsRejected() {
        Clock fixedClock = Clock.fixed(Instant.parse("2026-12-15T00:00:00Z"), ZoneOffset.UTC);
        JwtTokenProvider provider = new JwtTokenProvider(objectMapper, TEST_SECRET, 60, fixedClock);

        User worker = User.builder()
                .username("worker")
                .passwordHash("hashed")
                .displayName("현장 작업자")
                .role(UserRole.WORKER)
                .active(true)
                .build();

        String token = provider.createToken(worker);
        String tampered = token.substring(0, token.length() - 2) + "XX";

        assertThat(provider.parseAndValidate(tampered)).isEmpty();
    }

    @Test
    @DisplayName("만료 시간이 지난 JWT는 검증에 실패한다")
    void expiredTokenIsRejected() {
        Clock issueClock = Clock.fixed(Instant.parse("2026-12-15T00:00:00Z"), ZoneOffset.UTC);
        Clock expiredClock = Clock.fixed(Instant.parse("2026-12-15T02:00:00Z"), ZoneOffset.UTC);

        JwtTokenProvider issuer = new JwtTokenProvider(objectMapper, TEST_SECRET, 30, issueClock);
        JwtTokenProvider verifier = new JwtTokenProvider(objectMapper, TEST_SECRET, 30, expiredClock);

        User worker = User.builder()
                .username("worker")
                .passwordHash("hashed")
                .displayName("현장 작업자")
                .role(UserRole.WORKER)
                .active(true)
                .build();

        String token = issuer.createToken(worker);

        assertThat(verifier.parseAndValidate(token)).isEmpty();
    }

    @Test
    @DisplayName("32바이트 미만의 약한 JWT 비밀키 설정 시 예외가 발생한다")
    void shortSecretThrowsException() {
        assertThatThrownBy(() -> new JwtTokenProvider(objectMapper, "too-short-secret", 60, Clock.systemUTC()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("최소 32바이트");
    }
}
