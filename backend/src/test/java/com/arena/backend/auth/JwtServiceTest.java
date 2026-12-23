package com.arena.backend.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

import com.arena.backend.user.User;

class JwtServiceTest {

    private static final String SECRET = "0123456789abcdef0123456789abcdef";

    @Test
    void issuesAndReadsToken() {
        JwtService service = new JwtService(SECRET, 60);
        User user = new User();
        user.setId("user-1");
        user.setUsername("ravi");

        String token = service.issue(user);

        assertEquals("user-1", service.extractSubject(token));
    }

    @Test
    void rejectsShortSecret() {
        assertThrows(IllegalStateException.class, () -> new JwtService("too-short", 60));
    }
}
