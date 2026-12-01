package com.simcarriscosemossas.controller;

import java.time.LocalDateTime;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.simcarriscosemossas.entity.ConfiguracaoLoja;
import com.simcarriscosemossas.repository.ConfiguracaoLojaRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/configuracoes")
public class ConfiguracaoController {

    @Autowired
    private ConfiguracaoLojaRepository configuracaoLojaRepository;

    @GetMapping("/pix")
    public ResponseEntity<ConfiguracaoLoja> obterConfiguracaoPix() {
        ConfiguracaoLoja config = configuracaoLojaRepository.findAll().stream().findFirst().orElseGet(() -> {
            ConfiguracaoLoja padrao = ConfiguracaoLoja.builder()
                    .chavePix("")
                    .beneficiarioPix("SIM CAR RISCOS E MOSSAS")
                    .nomeLoja("SIM CAR RISCOS E MOSSAS")
                    .dataAtualizacao(LocalDateTime.now())
                    .build();
            return configuracaoLojaRepository.save(padrao);
        });
        return ResponseEntity.ok(config);
    }

    @PutMapping("/pix")
    public ResponseEntity<?> atualizarConfiguracaoPix(
            @RequestBody Map<String, String> payload,
            HttpSession session) {

        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas o administrador pode alterar as configurações da chave PIX."));
        }

        String chavePix = payload.get("chavePix");
        String beneficiarioPix = payload.get("beneficiarioPix");
        String nomeLoja = payload.get("nomeLoja");
        String emailBackup = payload.get("emailBackup");

        ConfiguracaoLoja config = configuracaoLojaRepository.findAll().stream().findFirst().orElseGet(() ->
                ConfiguracaoLoja.builder().build()
        );

        if (chavePix != null) {
            config.setChavePix(chavePix.trim());
        }
        if (beneficiarioPix != null) {
            config.setBeneficiarioPix(beneficiarioPix.trim());
        }
        if (nomeLoja != null && !nomeLoja.isBlank()) {
            config.setNomeLoja(nomeLoja.trim());
        }
        if (emailBackup != null) {
            config.setEmailBackup(emailBackup.trim());
        }
        config.setDataAtualizacao(LocalDateTime.now());

        ConfiguracaoLoja salva = configuracaoLojaRepository.save(config);
        return ResponseEntity.ok(salva);
    }

    private boolean isAdmin(HttpSession session) {
        return Boolean.TRUE.equals(session.getAttribute("usuario-admin"));
    }
}
