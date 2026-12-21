package com.chesscoach.backend.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class RateLimitFilterTest {

    private final RateLimitFilter filter = new RateLimitFilter();

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletResponse sendRequest(String method, String servletPath, String remoteAddr) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, servletPath);
        request.setServletPath(servletPath);
        request.setRemoteAddr(remoteAddr);

        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        filter.doFilter(request, response, chain);
        return response;
    }

    private void authenticateAs(String email) {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(email, null, List.of())
        );
    }

    @Test
    void analysisEndpoint_Allows20ThenReturns429() throws Exception {
        authenticateAs("alan@example.com");

        for (int i = 0; i < 20; i++) {
            MockHttpServletResponse res = sendRequest("GET", "/analysis", "127.0.0.1");
            assertEquals(200, res.getStatus());
        }

        MockHttpServletResponse blocked = sendRequest("GET", "/analysis", "127.0.0.1");
        assertEquals(429, blocked.getStatus());
        assertEquals("60", blocked.getHeader("Retry-After"));
        assertTrue(blocked.getContentAsString().contains("Too Many Requests"));
    }

    @Test
    void chatEndpoint_TracksDistinctUsersIndependently() throws Exception {
        authenticateAs("user1@example.com");
        for (int i = 0; i < 10; i++) {
            assertEquals(200, sendRequest("POST", "/chat/sessions/1/messages", "10.0.0.1").getStatus());
        }
        assertEquals(429, sendRequest("POST", "/chat/sessions/1/messages", "10.0.0.1").getStatus());

        // Different user behind the EXACT same IP must still pass
        authenticateAs("user2@example.com");
        assertEquals(200, sendRequest("POST", "/chat/sessions/1/messages", "10.0.0.1").getStatus());
    }

    @Test
    void unprotectedEndpoint_NeverRateLimited() throws Exception {
        authenticateAs("alan@example.com");
        for (int i = 0; i < 30; i++) {
            assertEquals(200, sendRequest("GET", "/games", "127.0.0.1").getStatus());
        }
    }

    @Test
    void optionsPreflight_AlwaysBypassed() throws Exception {
        for (int i = 0; i < 30; i++) {
            assertEquals(200, sendRequest("OPTIONS", "/analysis", "127.0.0.1").getStatus());
        }
    }
}
