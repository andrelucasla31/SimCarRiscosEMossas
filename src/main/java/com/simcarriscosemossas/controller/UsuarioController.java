package com.simcarriscosemossas.controller;

import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.service.UsuarioService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import jakarta.servlet.http.HttpSession;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    @Autowired
    private UsuarioService usuarioService;

    @Autowired
    private com.simcarriscosemossas.service.LoginRateLimitService loginRateLimitService;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    @GetMapping
    public ResponseEntity<List<Usuario>> listarTodos(HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        List<Usuario> usuarios = usuarioService.listarTodos();
        return ResponseEntity.ok(usuarios);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Usuario> obterPorId(@PathVariable Long id, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        Usuario usuario = usuarioService.obterPorId(id);
        if (usuario != null) {
            return ResponseEntity.ok(usuario);
        }
        return ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Usuario usuario, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem criar usuários."));
        }

        try {
            Usuario usuarioCriado = usuarioService.salvar(usuario);
            return ResponseEntity.status(HttpStatus.CREATED).body(usuarioCriado);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Usuario usuarioAtualizado, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem atualizar usuários."));
        }

        Usuario usuarioExistente = usuarioService.obterPorId(id);
        if (usuarioExistente == null) {
            return ResponseEntity.notFound().build();
        }

        try {
            usuarioAtualizado.setId(id);
            Usuario usuarioAtualizadoResult = usuarioService.salvar(usuarioAtualizado);
            return ResponseEntity.ok(usuarioAtualizadoResult);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deletar(@PathVariable Long id, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem excluir usuários."));
        }

        Long currentUserId = (Long) session.getAttribute("usuario-autenticado");
        if (id.equals(currentUserId)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("message", "Você não pode excluir o seu próprio usuário logado."));
        }

        Usuario usuario = usuarioService.obterPorId(id);
        if (usuario != null) {
            if (adminUsername.equalsIgnoreCase(usuario.getUsuario())) {
                return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                        .body(Map.of("message", "O usuário administrador padrão não pode ser excluído."));
            }
            usuarioService.deletar(id);
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.notFound().build();
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestParam String usuario,
            @RequestParam String senha,
            jakarta.servlet.http.HttpServletRequest request,
            HttpSession session) {
        String clientIp = request.getRemoteAddr();
        String rateLimitKey = usuario.trim().toLowerCase() + "_" + clientIp;

        if (loginRateLimitService.isBlocked(rateLimitKey)) {
            long remaining = loginRateLimitService.getRemainingLockMinutes(rateLimitKey);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Muitas tentativas incorretas. Tente novamente em " + remaining + " minuto(s)."));
        }

        Usuario usuarioAutenticado = usuarioService.autenticar(usuario, senha);
        if (usuarioAutenticado != null) {
            loginRateLimitService.resetAttempts(rateLimitKey);
            session.setAttribute("usuario-autenticado", usuarioAutenticado.getId());
            boolean ehAdmin = adminUsername.equalsIgnoreCase(usuarioAutenticado.getUsuario())
                    || Boolean.TRUE.equals(usuarioAutenticado.getAdministrador());
            session.setAttribute("usuario-admin", ehAdmin);
            return ResponseEntity.ok(Map.of("admin", isAdmin(session)));
        }

        loginRateLimitService.registerFailedAttempt(rateLimitKey);
        if (loginRateLimitService.isBlocked(rateLimitKey)) {
            long remaining = loginRateLimitService.getRemainingLockMinutes(rateLimitKey);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("message", "Conta bloqueada temporariamente. Tente novamente em " + remaining + " minuto(s)."));
        }

        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("message", "Usuário ou senha inválidos."));
    }

    @GetMapping("/me")
    public ResponseEntity<Map<String, Boolean>> currentUser(HttpSession session) {
        if (!isAuthenticated(session)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(Map.of("admin", isAdmin(session)));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpSession session) {
        session.invalidate();
        return ResponseEntity.noContent().build();
    }

    private boolean isAuthenticated(HttpSession session) {
        return session.getAttribute("usuario-autenticado") != null;
    }

    private boolean isAdmin(HttpSession session) {
        Object adminAttr = session.getAttribute("usuario-admin");
        if (Boolean.TRUE.equals(adminAttr)) {
            return true;
        }
        Long currentUserId = (Long) session.getAttribute("usuario-autenticado");
        if (currentUserId != null) {
            Usuario u = usuarioService.obterPorId(currentUserId);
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
