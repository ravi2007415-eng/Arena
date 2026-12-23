package com.arena.backend.auth.dto;

import java.time.Instant;

import com.arena.backend.user.User;

public record UserResponse(
        String id,
        String username,
        String email,
        String phone,
        String displayName,
        String role,
        String accountType,
        String avatarUrl,
        boolean emailVerified,
        boolean phoneVerified,
        Instant createdAt
) {
    public static UserResponse from(User user) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getPhone(),
                user.getDisplayName(),
                user.getRole().name(),
                user.getAccountType().name(),
                user.getAvatarUrl(),
                user.isEmailVerified(),
                user.isPhoneVerified(),
                user.getCreatedAt()
        );
    }
}
