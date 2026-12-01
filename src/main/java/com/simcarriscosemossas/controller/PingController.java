package com.simcarriscosemossas.controller;

import java.time.LocalDateTime;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoint público ultraleve para verificação de saúde (Health Check)
 * e prevenção de Cold Start no Render.
 */
@RestController
@RequestMapping("/api/ping")
public class PingController {

    @GetMapping
    public ResponseEntity<Map<String, Object>> ping() {
        return ResponseEntity.ok(Map.of(
            "status", "UP",
            "service", "SIM CAR RISCOS E MOSSAS",
            "timestamp", LocalDateTime.now().toString()
        ));
    }
}
