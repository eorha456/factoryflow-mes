package com.lgb.factoryflow.domain.auth.service;

import com.lgb.factoryflow.domain.auth.dto.AuthUserResponse;
import com.lgb.factoryflow.domain.auth.dto.LoginRequest;
import com.lgb.factoryflow.domain.auth.dto.LoginResponse;
import com.lgb.factoryflow.domain.auth.entity.UserRole;
import com.lgb.factoryflow.domain.auth.repository.UserRepository;
import com.lgb.factoryflow.global.exception.BusinessException;
import com.lgb.factoryflow.global.security.JwtTokenProvider;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class AuthIntegrationTest {

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Test
    @DisplayName("초기 시딩된 admin/worker 계정이 BCrypt 해시로 저장되며 로그인 시 유효한 JWT를 발급한다")
    void seededUsersCanLoginAndReceiveValidJwt() {
        assertThat(userRepository.findByUsername("admin")).isPresent();
        assertThat(userRepository.findByUsername("worker")).isPresent();
        assertThat(userRepository.findByUsername("admin").get().getPasswordHash())
                .isNotEqualTo("admin1234")
                .startsWith("$2");

        LoginResponse adminLogin = authService.login(new LoginRequest("admin", "admin1234"));
        assertThat(adminLogin.getTokenType()).isEqualTo("Bearer");
        assertThat(adminLogin.getUser().getRole()).isEqualTo(UserRole.ADMIN);

        Optional<JwtTokenProvider.TokenPrincipal> principal =
                jwtTokenProvider.parseAndValidate(adminLogin.getAccessToken());
        assertThat(principal).isPresent();
        assertThat(principal.get().username()).isEqualTo("admin");
        assertThat(principal.get().role()).isEqualTo(UserRole.ADMIN);

        AuthUserResponse workerMe = authService.getCurrentUser("worker");
        assertThat(workerMe.getRole()).isEqualTo(UserRole.WORKER);
    }

    @Test
    @DisplayName("비밀번호가 틀리면 401 Unauthorized BusinessException이 발생한다")
    void wrongPasswordThrowsUnauthorized() {
        assertThatThrownBy(() -> authService.login(new LoginRequest("admin", "wrong-password")))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }
}
