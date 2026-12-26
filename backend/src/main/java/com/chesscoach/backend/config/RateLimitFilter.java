package com.chesscoach.backend.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

public class RateLimitFilter extends OncePerRequestFilter {
    private final ConcurrentHashMap<String, Deque<Long>> requestLogs = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain) throws ServletException, IOException {
        // skip rate limiting for options request send
        if("OPTIONS".equalsIgnoreCase(request.getMethod())){
            filterChain.doFilter(request,response);
            return;
        }
        // access the path of request
        String path = request.getServletPath();
        int maxRequests;
        long windowMs = 60_000L;
        // set limit acc to paths
        if(path.equals("/analysis")){
            maxRequests = 20;
        } else if (path.startsWith("/chat") || (path.startsWith("/coach") && !path.equals("/coach/status"))) {
            maxRequests = 10;
        }else{
            filterChain.doFilter(request,response);
            return;
        }
        // get the user
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String clientId;
        if(auth != null && auth.isAuthenticated() && !(auth instanceof AnonymousAuthenticationToken)){
            clientId = "user:"+auth.getName();
        }else{
            clientId = "ip:"+request.getRemoteAddr(); // use ip for no auth endpoints as user!
        }
        // generate the rate-limit key with endpoint,user as key
        String bucket = path.startsWith("/analysis")?"analysis":
                path.startsWith("/chat")?"chat":"coach";
        String key = bucket+":"+clientId;
        // check user rate of request
        long now = System.currentTimeMillis();
        Deque<Long> timestamps = requestLogs.computeIfAbsent(key,k->new ArrayDeque<Long>());

        boolean status;
        synchronized (timestamps){
            while (!timestamps.isEmpty() &&
                    timestamps.peekFirst() <= now - windowMs) {
                timestamps.pollFirst();
            }
            if (timestamps.size()>=maxRequests){
                status = false;
            }else{
                timestamps.addLast(now);
                status = true;
            }
        }
        if (!status) {
            response.setStatus(429);
            response.setHeader("Retry-After", "60");
            response.setContentType("application/json");

            response.getWriter().write(
                    "{\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded. Please try again shortly.\"}"
            );
            return;
        }

        filterChain.doFilter(request, response);
    }
}
