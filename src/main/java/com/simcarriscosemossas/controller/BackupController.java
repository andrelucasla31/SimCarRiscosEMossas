package com.simcarriscosemossas.controller;

import java.io.InputStream;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.simcarriscosemossas.entity.ConfiguracaoLoja;
import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.repository.ConfiguracaoLojaRepository;
import com.simcarriscosemossas.repository.UsuarioRepository;
import com.simcarriscosemossas.service.BackupService;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/backup")
public class BackupController {

    @Autowired
    private BackupService backupService;

    @Autowired
    private ConfiguracaoLojaRepository configuracaoLojaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    /**
     * Consulta o status atual da rotina de backup.
     */
    @GetMapping("/status")
    public ResponseEntity<?> obterStatus(HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem visualizar o status de backup."));
        }
        return ResponseEntity.ok(backupService.obterStatusBackup());
    }

    /**
     * Faz download direto do arquivo de backup (.json) no navegador.
     */
    @GetMapping("/download")
    public ResponseEntity<?> baixarBackup(HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem baixar o backup."));
        }

        try {
            byte[] bytes = backupService.gerarBackupJsonBytes();
            String nomeArquivo = "backup-simcar-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm")) + ".json";

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + nomeArquivo + "\"")
                    .contentType(MediaType.APPLICATION_JSON)
                    .contentLength(bytes.length)
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Erro ao gerar arquivo de backup: " + e.getMessage()));
        }
    }

    /**
     * Dispara o envio imediato do backup para o e-mail cadastrado.
     */
    @PostMapping("/enviar-email")
    public ResponseEntity<?> enviarPorEmail(
            @RequestBody(required = false) Map<String, String> payload,
            HttpSession session) {

        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem disparar o backup por e-mail."));
        }

        String emailDestino = payload != null ? payload.get("email") : null;
        Map<String, Object> resultado = backupService.enviarBackupPorEmailManual(emailDestino);

        if (Boolean.TRUE.equals(resultado.get("sucesso"))) {
            return ResponseEntity.ok(resultado);
        } else {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(resultado);
        }
    }

    /**
     * Atualiza o e-mail que receberá os backups diários das 02:00.
     */
    @PutMapping("/email-destino")
    public ResponseEntity<?> atualizarEmailDestino(
            @RequestBody Map<String, String> payload,
            HttpSession session) {

        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem alterar as configurações de backup."));
        }

        String email = payload.get("email");
        if (email == null || email.trim().isEmpty() || !email.contains("@")) {
            return ResponseEntity.badRequest().body(Map.of("message", "Informe um endereço de e-mail válido."));
        }

        ConfiguracaoLoja loja = configuracaoLojaRepository.findAll().stream().findFirst().orElseGet(() ->
                ConfiguracaoLoja.builder()
                        .chavePix("")
                        .beneficiarioPix("SIM CAR RISCOS E MOSSAS")
                        .nomeLoja("SIM CAR RISCOS E MOSSAS")
                        .build()
        );

        loja.setEmailBackup(email.trim());
        loja.setDataAtualizacao(LocalDateTime.now());
        configuracaoLojaRepository.save(loja);

        return ResponseEntity.ok(Map.of(
                "sucesso", true,
                "mensagem", "E-mail de backup atualizado para: " + email.trim()
        ));
    }

    /**
     * Restaura os dados a partir de um arquivo JSON enviado pelo usuário.
     */
    @PostMapping("/restaurar")
    public ResponseEntity<?> restaurarBackup(
            @RequestParam("arquivo") MultipartFile arquivo,
            @RequestParam(value = "limparAntes", defaultValue = "false") boolean limparAntes,
            HttpSession session) {

        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores têm permissão para restaurar backups."));
        }

        if (arquivo.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O arquivo de backup enviado está vazio."));
        }

        try (InputStream is = arquivo.getInputStream()) {
            Map<String, Object> resultado = backupService.restaurarBackup(is, limparAntes);
            return ResponseEntity.ok(resultado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Falha crítica durante a restauração: " + e.getMessage()));
        }
    }

    private boolean isAdmin(HttpSession session) {
        if (session == null) return false;
        Object adminAttr = session.getAttribute("usuario-admin");
        if (Boolean.TRUE.equals(adminAttr)) {
            return true;
        }
        Long currentUserId = (Long) session.getAttribute("usuario-autenticado");
        if (currentUserId != null) {
            Usuario u = usuarioRepository.findById(currentUserId).orElse(null);
            if (u != null) {
                boolean ehAdmin = adminUsername.equalsIgnoreCase(u.getUsuario())
                        || Boolean.TRUE.equals(u.getAdministrador());
                session.setAttribute("usuario-admin", ehAdmin);
                return ehAdmin;
            }
        }
        return false;
    }
}
