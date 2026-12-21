package com.chesscoach.backend.auth.dto;

import com.chesscoach.backend.auth.entity.User;

import java.util.UUID;

public record UserDto(
        UUID id,
        String username,
        String email
) {
    // helper to convert user to UserDto
    public static UserDto fromEntity(User user){
        return new UserDto(
                user.getId(),
                user.getDisplayName(),
                user.getEmail()
        );
    }
}
