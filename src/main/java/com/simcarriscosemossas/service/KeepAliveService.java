package com.simcarriscosemossas.service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Serviço responsável por manter a aplicação acordada e aquecida no Render.
 * 
 * Envia requisições HTTP para si mesma e para a aplicação parceira a cada 4 minutos (240.000 ms),
 * garantindo tráfego cruzado e impedindo a hibernação por inatividade (limite de 15 min do Render).
 */
@Component
public class KeepAliveService {

    private static final Logger log = LoggerFactory.getLogger(KeepAliveService.class);

    @Value("${app.keep-alive.urls:https://simcarriscosemossas.onrender.com/api/ping}")
    private String urlsConfig;

    @Value("${app.keep-alive.enabled:true}")
    private boolean enabled;

    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(15))
            .followRedirects(HttpClient.Redirect.ALWAYS)
            .build();

    /**
     * Executa a cada 4 minutos (240.000 ms), com delay inicial de 15 segundos após o boot.
     */
    @Scheduled(fixedRate = 240000, initialDelay = 15000)
    public void keepAlive() {
        if (!enabled || urlsConfig == null || urlsConfig.isBlank()) {
            return;
        }

        String[] urls = urlsConfig.split(",");
        for (String urlItem : urls) {
            String target = urlItem.trim();
            if (target.isEmpty()) {
                continue;
            }

            if (!target.startsWith("http://") && !target.startsWith("https://")) {
                target = "https://" + target;
            }

            try {
                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(target))
                        .header("User-Agent", "KeepAliveService-SpringBoot/3.0")
                        .GET()
                        .timeout(Duration.ofSeconds(20))
                        .build();

                HttpResponse<Void> response = httpClient.send(request, HttpResponse.BodyHandlers.discarding());
                log.info("[Keep-Alive] Ping enviado com sucesso para: {} | Status HTTP: {}", target, response.statusCode());
            } catch (Exception e) {
                log.warn("[Keep-Alive] Aviso ao enviar ping para {}: {}", target, e.getMessage());
            }
        }
    }
}
