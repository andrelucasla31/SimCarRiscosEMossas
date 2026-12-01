package com.simcarriscosemossas.config;

import java.io.IOException;

import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

/**
 * Interceptor de páginas estáticas:
 * - Redireciona usuários não autenticados que acessam "/" ou "/index.html" para "/login.html".
 * - Redireciona usuários já autenticados que acessam "/login.html" diretamente para "/index.html".
 */
@Component
public class PageAuthenticationInterceptor implements HandlerInterceptor {

    private static final String AUTHENTICATED_USER = "usuario-autenticado";

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
            throws IOException {
        String uri = request.getRequestURI();
        String contextPath = request.getContextPath();
        String path = uri.substring(contextPath.length());

        HttpSession session = request.getSession(false);
        boolean isAuthenticated = session != null && session.getAttribute(AUTHENTICATED_USER) != null;

        // Se tentar acessar a raiz ou index.html sem estar autenticado, vai para o login
        if ("/".equals(path) || "/index.html".equals(path)) {
            if (!isAuthenticated) {
                response.sendRedirect(contextPath + "/login.html");
                return false;
            }
        }

        // Se já estiver logado e tentar abrir a tela de login, vai direto para a tela principal
        if ("/login.html".equals(path)) {
            if (isAuthenticated) {
                response.sendRedirect(contextPath + "/index.html");
                return false;
            }
        }

        return true;
    }
}
