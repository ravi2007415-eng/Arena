package com.arena.backend.auth.dto;

public record AuthResponse(String token, UserResponse user) {
}
