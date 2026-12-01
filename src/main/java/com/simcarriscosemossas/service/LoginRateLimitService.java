package com.simcarriscosemossas.service;

import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

@Service
public class LoginRateLimitService {

    private static final int MAX_ATTEMPTS = 5;
    private static final long LOCK_TIME_DURATION_MS = 15 * 60 * 1000; // 15 minutos

    private static class Attempt {
        int count;
        long firstAttemptTime;
        long lockedUntil;

        Attempt(int count, long firstAttemptTime) {
            this.count = count;
            this.firstAttemptTime = firstAttemptTime;
            this.lockedUntil = 0;
        }
    }

    private final ConcurrentHashMap<String, Attempt> attempts = new ConcurrentHashMap<>();

    public boolean isBlocked(String key) {
        Attempt attempt = attempts.get(key);
        if (attempt == null) {
            return false;
        }

        long now = System.currentTimeMillis();
        if (attempt.lockedUntil > now) {
            return true;
        }

        // Se o bloqueio expirou, limpa
        if (attempt.lockedUntil > 0 && attempt.lockedUntil <= now) {
            attempts.remove(key);
            return false;
        }

        // Se passou mais de 15 minutos desde a primeira tentativa sem atingir o bloqueio, reseta
        if (now - attempt.firstAttemptTime > LOCK_TIME_DURATION_MS) {
            attempts.remove(key);
            return false;
        }

        return false;
    }

    public void registerFailedAttempt(String key) {
        long now = System.currentTimeMillis();
        attempts.compute(key, (k, attempt) -> {
            if (attempt == null || (now - attempt.firstAttemptTime > LOCK_TIME_DURATION_MS && attempt.lockedUntil <= now)) {
                return new Attempt(1, now);
            }

            attempt.count++;
            if (attempt.count >= MAX_ATTEMPTS) {
                attempt.lockedUntil = now + LOCK_TIME_DURATION_MS;
            }
            return attempt;
        });
    }

    public void resetAttempts(String key) {
        attempts.remove(key);
    }

    public long getRemainingLockMinutes(String key) {
        Attempt attempt = attempts.get(key);
        if (attempt == null || attempt.lockedUntil <= System.currentTimeMillis()) {
            return 0;
        }
        long remainingMs = attempt.lockedUntil - System.currentTimeMillis();
        return (remainingMs / (60 * 1000)) + 1;
    }
}
