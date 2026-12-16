package com.chesscoach.backend.auth.service;

import com.chesscoach.backend.auth.dto.AuthResponse;
import com.chesscoach.backend.auth.dto.LoginRequest;
import com.chesscoach.backend.auth.dto.RegisterRequest;
import com.chesscoach.backend.auth.entity.User;
import com.chesscoach.backend.auth.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
public class AuthServiceTest {
    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;
    @Mock
    private AuthenticationManager authenticationManager;
    @InjectMocks
    private AuthService authService;

    @Test
    void register_Success_EncodesPasswordAndSavesUser() {
        String email = "test@example.com";
        String rawPassword = "myPassword123";
        String hashedPassword = "hashed_password";
        // no user exist
        when(userRepository.findByEmail(email))
                .thenReturn(Optional.empty());
        // make it return the fake hashed password
        when(passwordEncoder.encode(rawPassword))
                .thenReturn(hashedPassword);

        RegisterRequest request = new RegisterRequest();
        request.setUsername("test_user");
        request.setEmail(email);
        request.setPassword(rawPassword);
        // Act
        User savedUser = authService.register(request);
        // Assert
        assertEquals(hashedPassword, savedUser.getPasswordHash());
        // Was save() called with this particular savedUser object exactly once on the mock userRepo
        verify(userRepository, times(1)).save(savedUser);
    }

    @Test
    void register_DuplicateEmail_ThrowsIllegalArgumentException() {
        String email = "test@example.com";

        User existingUser = new User();
        existingUser.setEmail(email);

        // Arrange: Pretend the email already exists
        when(userRepository.findByEmail(email))
                .thenReturn(Optional.of(existingUser));

        RegisterRequest request = new RegisterRequest();
        request.setUsername("test_user");
        request.setEmail(email);
        request.setPassword("myPassword123");

        // Act + Assert: Expect an exception
        assertThrows(IllegalArgumentException.class, () -> {
            authService.register(request);
        });

        // Verify: These operations must never happen
        verify(passwordEncoder, never()).encode(anyString());
        verify(userRepository, never()).save(any(User.class));
    }
    @Test
    void login_ValidCredentials_ReturnsJwtToken() {

        String email = "test@example.com";
        String password = "myPassword123";
        String expectedToken = "mock.jwt.token";

        // Arrange: Create a mock user
        User user = new User();
        user.setEmail(email);

        // Arrange: Authentication succeeds
        when(authenticationManager.authenticate(
                any(UsernamePasswordAuthenticationToken.class)))
                .thenReturn(new UsernamePasswordAuthenticationToken(email, password));

        // Arrange: Repository returns the user
        when(userRepository.findByEmail(email))
                .thenReturn(Optional.of(user));

        // Arrange: JWT service returns a fake token
        when(jwtService.generateToken(user))
                .thenReturn(expectedToken);

        LoginRequest request = new LoginRequest();
        request.setEmail(email);
        request.setPassword(password);

        // Act
        AuthResponse response = authService.login(request);

        // Assert
        assertEquals(expectedToken, response.getToken());

        // Verify
        verify(authenticationManager).authenticate(
                any(UsernamePasswordAuthenticationToken.class));
        verify(jwtService).generateToken(user);
    }
    @Test
    void login_InvalidCredentials_ThrowsBadCredentialsException() {

        String email = "test@example.com";
        String password = "wrongPassword";

        // Arrange: Authentication fails
        when(authenticationManager.authenticate(
                any(UsernamePasswordAuthenticationToken.class)))
                .thenThrow(new BadCredentialsException("Invalid credentials"));

        LoginRequest request = new LoginRequest();
        request.setEmail(email);
        request.setPassword(password);

        // Act + Assert
        assertThrows(BadCredentialsException.class, () -> {
            authService.login(request);
        });

        // Verify: JWT must never be generated
        verify(jwtService, never()).generateToken(any(User.class));

        // Verify: Repository lookup must never happen
        verify(userRepository, never()).findByEmail(anyString());
    }
}
