package com.simcarriscosemossas.config;

import java.io.IOException;

import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import jakarta.servlet.Filter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletResponse;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Filtro global de segurança que injeta cabeçalhos HTTP recomendados pela OWASP
 * para proteção contra Clickjacking, MIME-Sniffing e XSS.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class SecurityHeadersFilter implements Filter {

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        if (response instanceof HttpServletResponse) {
            HttpServletResponse httpResponse = (HttpServletResponse) response;
            // Impede ataques de interpretação de tipo MIME
            httpResponse.setHeader("X-Content-Type-Options", "nosniff");
            // Impede clickjacking (embutir em iframes de outros domínios)
            httpResponse.setHeader("X-Frame-Options", "DENY");
            // Política de referência segura
            httpResponse.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
            // Restringe APIs de hardware desnecessárias
            httpResponse.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
            // Proteção XSS legada para navegadores mais antigos
            httpResponse.setHeader("X-XSS-Protection", "1; mode=block");
        }
        chain.doFilter(request, response);
    }
}
