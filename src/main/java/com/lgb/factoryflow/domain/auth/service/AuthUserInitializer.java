package com.lgb.factoryflow.domain.auth.service;

import com.lgb.factoryflow.domain.auth.entity.User;
import com.lgb.factoryflow.domain.auth.entity.UserRole;
import com.lgb.factoryflow.domain.auth.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
public class AuthUserInitializer implements ApplicationRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.auth.seed.enabled:true}")
    private boolean seedEnabled;

    @Value("${app.auth.seed.admin-username:admin}")
    private String adminUsername;

    @Value("${app.auth.seed.admin-password:}")
    private String adminPassword;

    @Value("${app.auth.seed.worker-username:worker}")
    private String workerUsername;

    @Value("${app.auth.seed.worker-password:}")
    private String workerPassword;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!seedEnabled) {
            return;
        }
        seedIfMissing(adminUsername, adminPassword, "생산 관리자", UserRole.ADMIN);
        seedIfMissing(workerUsername, workerPassword, "현장 작업자", UserRole.WORKER);
    }

    private void seedIfMissing(String username, String rawPassword, String displayName, UserRole role) {
        if (username == null || username.isBlank() || rawPassword == null || rawPassword.isBlank()) {
            return;
        }
        if (userRepository.existsByUsername(username.trim())) {
            return;
        }
        User user = User.builder()
                .username(username.trim())
                .passwordHash(passwordEncoder.encode(rawPassword))
                .displayName(displayName)
                .role(role)
                .active(true)
                .build();
        userRepository.save(user);
        log.info("초기 사용자 계정 시딩 완료: username={}, role={}", user.getUsername(), user.getRole());
    }
}
