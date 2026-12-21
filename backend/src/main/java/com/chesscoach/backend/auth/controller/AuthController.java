package com.chesscoach.backend.auth.controller;

import com.chesscoach.backend.auth.dto.AuthResponse;
import com.chesscoach.backend.auth.dto.LoginRequest;
import com.chesscoach.backend.auth.dto.RegisterRequest;
import com.chesscoach.backend.auth.dto.UserDto;
import com.chesscoach.backend.auth.entity.User;
import com.chesscoach.backend.auth.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<UserDto> register(@Valid @RequestBody RegisterRequest request){
        User createdUser = authService.register(request);
        UserDto userDto = UserDto.fromEntity(createdUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(userDto);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request){
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }
}
