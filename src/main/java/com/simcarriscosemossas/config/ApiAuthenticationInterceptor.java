package com.simcarriscosemossas.config;

import java.io.IOException;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class ApiAuthenticationInterceptor implements HandlerInterceptor {

    private static final String AUTHENTICATED_USER = "usuario-autenticado";

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        if (!path.startsWith("/api/") || "/api/usuarios/login".equals(path) || "/api/ping".equals(path)) {
            return true;
        }

        if (request.getSession(false) != null
                && request.getSession(false).getAttribute(AUTHENTICATED_USER) != null) {
            return true;
        }

        response.sendError(HttpStatus.UNAUTHORIZED.value(), "Autenticacao necessaria");
        return false;
    }
}
