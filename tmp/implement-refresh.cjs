const fs = require('fs');
const root = 'C:/Dev/Projects/Perso/orval-map/src/main/java/com/orvalmap/';
function write(p,s){fs.writeFileSync(root+p,s);}
write('model/RefreshSession.java', `package com.orvalmap.model;
import jakarta.persistence.*;
import lombok.*;
import java.time.Instant;
@Entity @Getter @Setter @NoArgsConstructor
public class RefreshSession {
    @Id private String tokenHash;
    @Column(nullable=false) private Long userId;
    @Column(nullable=false) private String passwordFingerprint;
    @Column(nullable=false) private Instant expiresAt;
}
`);
write('repository/RefreshSessionRepository.java', `package com.orvalmap.repository;
import com.orvalmap.model.RefreshSession;
import org.springframework.data.jpa.repository.*;
import jakarta.persistence.LockModeType;
import java.util.Optional;
public interface RefreshSessionRepository extends JpaRepository<RefreshSession, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RefreshSession s where s.tokenHash = :hash")
    Optional<RefreshSession> findLockedByHash(String hash);
}
`);
write('service/RefreshSessionService.java', `package com.orvalmap.service;
import com.orvalmap.model.*;
import com.orvalmap.repository.*;
import com.orvalmap.security.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.security.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class RefreshSessionService {
    private final RefreshSessionRepository sessions;
    private final UserRepository users;
    private final JwtUtil jwt;
    private static final SecureRandom RANDOM = new SecureRandom();
    public record Tokens(String token, String refreshToken) {}
    static String hash(String value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8))); }
        catch (NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    @Transactional
    public Tokens issue(User user) {
        byte[] bytes = new byte[32]; RANDOM.nextBytes(bytes);
        String credential = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        RefreshSession session = new RefreshSession();
        session.setTokenHash(hash(credential)); session.setUserId(user.getId());
        session.setPasswordFingerprint(hash(user.getPassword()));
        session.setExpiresAt(Instant.now().plus(Duration.ofDays(90)));
        sessions.save(session);
        return new Tokens(jwt.generateToken(new UserDetailsImpl(user)), credential);
    }
    @Transactional
    public Tokens refresh(String credential) {
        if (credential == null || credential.length() != 43) throw unauthorized();
        RefreshSession session = sessions.findLockedByHash(hash(credential)).orElseThrow(this::unauthorized);
        if (!session.getExpiresAt().isAfter(Instant.now())) throw unauthorized();
        User user = users.findById(session.getUserId()).orElseThrow(this::unauthorized);
        if (!session.getPasswordFingerprint().equals(hash(user.getPassword()))) throw unauthorized();
        session.setExpiresAt(Instant.now().plus(Duration.ofDays(90)));
        sessions.save(session);
        return new Tokens(jwt.generateToken(new UserDetailsImpl(user)), credential);
    }
    @Transactional
    public void revoke(String credential) {
        if (credential != null && credential.length() == 43)
            sessions.findLockedByHash(hash(credential)).ifPresent(sessions::delete);
    }
    private ResponseStatusException unauthorized() { return new ResponseStatusException(HttpStatus.UNAUTHORIZED); }
}
`);
let p=root+'controller/AuthController.java';
let s=fs.readFileSync(p,'utf8');
s=s.replace('private final EmailService emailService;', 'private final EmailService emailService;\n    private final com.orvalmap.service.RefreshSessionService refreshSessions;');
s=s.replaceAll('return ResponseEntity.ok(new AuthResponse(jwtToken));', 'return ResponseEntity.ok(refreshSessions.issue(userDetails.getUser()));');
s=s.replace('    // --- DTOs ---', `    @PostMapping("/refresh")
    public ResponseEntity<?> refresh(@RequestBody RefreshRequest request) {
        return ResponseEntity.ok().cacheControl(org.springframework.http.CacheControl.noStore()).body(refreshSessions.refresh(request.getRefreshToken()));
    }
    @PostMapping("/logout")
    public ResponseEntity<?> logout(@RequestBody RefreshRequest request) {
        refreshSessions.revoke(request.getRefreshToken());
        return ResponseEntity.noContent().build();
    }
    @Data static class RefreshRequest { private String refreshToken; }
    // --- DTOs ---`);
fs.writeFileSync(p,s);
