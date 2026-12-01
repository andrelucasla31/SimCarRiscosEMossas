package com.simcarriscosemossas.config;

import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;

/**
 * Deserializador flexível para aceitar datas enviadas pelo frontend
 * nos formatos 'yyyy-MM-dd' (somente data) ou 'yyyy-MM-ddTHH:mm:ss' (ISO completo).
 */
public class LocalDateTimeFlexibleDeserializer extends JsonDeserializer<LocalDateTime> {

    @Override
    public LocalDateTime deserialize(JsonParser p, DeserializationContext ctxt) throws IOException {
        String text = p.getText();
        if (text == null || text.isBlank()) {
            return null;
        }
        text = text.trim();
        try {
            if (text.length() == 10) { // e.g. "2026-09-15"
                return LocalDate.parse(text).atTime(12, 0, 0);
            }
            if (text.endsWith("Z")) {
                return Instant.parse(text).atZone(ZoneId.systemDefault()).toLocalDateTime();
            }
            if (text.contains("+") || (text.contains("-") && text.lastIndexOf('-') > 10)) {
                return OffsetDateTime.parse(text).toLocalDateTime();
            }
            if (text.length() > 19) {
                text = text.substring(0, 19);
            }
            return LocalDateTime.parse(text);
        } catch (Exception e) {
            return LocalDateTime.now();
        }
    }
}
