package com.lgb.factoryflow.domain.auth.service;

import com.lgb.factoryflow.domain.auth.dto.AuthUserResponse;
import com.lgb.factoryflow.domain.auth.dto.LoginRequest;
import com.lgb.factoryflow.domain.auth.dto.LoginResponse;
import com.lgb.factoryflow.domain.auth.entity.User;
import com.lgb.factoryflow.domain.auth.repository.UserRepository;
import com.lgb.factoryflow.global.exception.BusinessException;
import com.lgb.factoryflow.global.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public LoginResponse login(LoginRequest request) {
        String normalizedUsername = request.getUsername().trim();
        User user = userRepository.findByUsername(normalizedUsername)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.UNAUTHORIZED,
                        "아이디 또는 비밀번호가 올바르지 않습니다."
                ));

        if (!user.isActive()) {
            throw new BusinessException(
                    HttpStatus.FORBIDDEN,
                    "비활성화된 계정입니다. 관리자에게 문의해 주세요."
            );
        }

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new BusinessException(
                    HttpStatus.UNAUTHORIZED,
                    "아이디 또는 비밀번호가 올바르지 않습니다."
            );
        }

        String accessToken = jwtTokenProvider.createToken(user);
        return LoginResponse.builder()
                .accessToken(accessToken)
                .tokenType("Bearer")
                .expiresInSeconds(jwtTokenProvider.getExpirationSeconds())
                .user(AuthUserResponse.from(user))
                .build();
    }

    public AuthUserResponse getCurrentUser(String username) {
        User user = userRepository.findByUsername(username)
                .filter(User::isActive)
                .orElseThrow(() -> new BusinessException(
                        HttpStatus.UNAUTHORIZED,
                        "유효하지 않은 사용자입니다. 다시 로그인해 주세요."
                ));
        return AuthUserResponse.from(user);
    }
}
