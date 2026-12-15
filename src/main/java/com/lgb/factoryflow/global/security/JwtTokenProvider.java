package com.lgb.factoryflow.global.security;

import com.lgb.factoryflow.domain.auth.entity.User;
import com.lgb.factoryflow.domain.auth.entity.UserRole;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;

@Component
public class JwtTokenProvider {

    private static final String HMAC_ALGORITHM = "HmacSHA256";
    private static final String HEADER_BASE64 = Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString("{\"alg\":\"HS256\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

    private final ObjectMapper objectMapper;
    private final byte[] secretBytes;
    private final long expirationSeconds;
    private final Clock clock;

    @Autowired
    public JwtTokenProvider(
            ObjectMapper objectMapper,
            @Value("${app.auth.jwt-secret}") String secret,
            @Value("${app.auth.token-expiration-minutes:480}") long expirationMinutes
    ) {
        this(objectMapper, secret, expirationMinutes, Clock.systemUTC());
    }

    JwtTokenProvider(ObjectMapper objectMapper, String secret, long expirationMinutes, Clock clock) {
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("app.auth.jwt-secret 값은 최소 32바이트 이상이어야 합니다.");
        }
        if (expirationMinutes <= 0) {
            throw new IllegalArgumentException("app.auth.token-expiration-minutes 값은 1 이상이어야 합니다.");
        }
        this.objectMapper = objectMapper;
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
        this.expirationSeconds = expirationMinutes * 60L;
        this.clock = clock;
    }

    public String createToken(User user) {
        long now = Instant.now(clock).getEpochSecond();
        long exp = now + expirationSeconds;
        JwtPayload payload = new JwtPayload(
                user.getUsername(),
                user.getId(),
                user.getRole().name(),
                now,
                exp
        );

        byte[] payloadBytes = objectMapper.writeValueAsBytes(payload);
        String payloadBase64 = Base64.getUrlEncoder().withoutPadding().encodeToString(payloadBytes);
        String signingInput = HEADER_BASE64 + "." + payloadBase64;
        String signatureBase64 = sign(signingInput);
        return signingInput + "." + signatureBase64;
    }

    public Optional<TokenPrincipal> parseAndValidate(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return Optional.empty();
        }

        String signingInput = parts[0] + "." + parts[1];
        byte[] expectedSig;
        byte[] providedSig;
        try {
            expectedSig = signBytes(signingInput);
            providedSig = Base64.getUrlDecoder().decode(parts[2]);
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }

        if (!MessageDigest.isEqual(expectedSig, providedSig)) {
            return Optional.empty();
        }

        try {
            byte[] payloadBytes = Base64.getUrlDecoder().decode(parts[1]);
            JwtPayload payload = objectMapper.readValue(payloadBytes, JwtPayload.class);
            if (payload == null || payload.sub() == null || payload.role() == null) {
                return Optional.empty();
            }
            long now = Instant.now(clock).getEpochSecond();
            if (payload.exp() <= now) {
                return Optional.empty();
            }
            UserRole role = UserRole.valueOf(payload.role());
            return Optional.of(new TokenPrincipal(payload.uid(), payload.sub(), role));
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    public long getExpirationSeconds() {
        return expirationSeconds;
    }

    private String sign(String signingInput) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(signBytes(signingInput));
    }

    private byte[] signBytes(String signingInput) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGORITHM);
            mac.init(new SecretKeySpec(secretBytes, HMAC_ALGORITHM));
            return mac.doFinal(signingInput.getBytes(StandardCharsets.UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("JWT 서명 생성에 실패했습니다.", e);
        }
    }

    public record TokenPrincipal(Long userId, String username, UserRole role) {
    }

    record JwtPayload(String sub, Long uid, String role, long iat, long exp) {
    }
}
