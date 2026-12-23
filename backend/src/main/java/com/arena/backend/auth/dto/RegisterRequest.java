package com.arena.backend.auth.dto;

import java.time.LocalDate;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank
        @Size(min = 3, max = 30)
        @Pattern(regexp = "^[a-zA-Z0-9._]+$", message = "use letters, numbers, dots or underscores only")
        String username,

        @NotBlank
        @Email
        String email,

        @Pattern(regexp = "^\\+?[0-9]{7,15}$", message = "must be a valid phone number")
        String phone,

        @NotBlank
        @Size(min = 8, max = 72)
        String password,

        @NotBlank
        String confirmPassword,

        @NotBlank
        @Size(max = 80)
        String displayName,

        @Past
        LocalDate dateOfBirth
) {
}
