package com.simcarriscosemossas.controller;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.simcarriscosemossas.entity.Funcionario;
import com.simcarriscosemossas.entity.Orcamento;
import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.repository.FuncionarioRepository;
import com.simcarriscosemossas.repository.OrcamentoRepository;
import com.simcarriscosemossas.repository.UsuarioRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/funcionarios")
public class FuncionarioController {

    @Autowired
    private FuncionarioRepository funcionarioRepository;

    @Autowired
    private OrcamentoRepository orcamentoRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    @GetMapping
    public ResponseEntity<List<Funcionario>> listarTodos() {
        return ResponseEntity.ok(funcionarioRepository.findAllByOrderByNomeAsc());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> obterPorId(@PathVariable Long id) {
        return funcionarioRepository.findById(id)
                .<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    public ResponseEntity<?> criar(@RequestBody Funcionario payload) {
        if (payload.getNome() == null || payload.getNome().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O nome do funcionário é obrigatório."));
        }
        if (payload.getTelefone() == null || payload.getTelefone().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O número de contato do funcionário é obrigatório."));
        }
        if (payload.getValorMaoDeObra() != null && payload.getValorMaoDeObra().compareTo(BigDecimal.ZERO) < 0) {
            return ResponseEntity.badRequest().body(Map.of("message", "O valor da mão de obra não pode ser negativo."));
        }

        String cpfLimpo = limparTexto(payload.getCpf(), 20);
        if (cpfLimpo != null) {
            Optional<Funcionario> existente = funcionarioRepository.findByCpf(cpfLimpo);
            if (existente.isPresent()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Já existe um funcionário cadastrado com este CPF."));
            }
        }

        Funcionario funcionario = Funcionario.builder()
                .nome(limparTexto(payload.getNome(), 150))
                .cpf(cpfLimpo)
                .pix(limparTexto(payload.getPix(), 150))
                .telefone(limparTexto(payload.getTelefone(), 30))
                .endereco(limparTexto(payload.getEndereco(), 250))
                .especialidade(limparTexto(payload.getEspecialidade(), 120))
                .valorMaoDeObra(payload.getValorMaoDeObra() != null ? payload.getValorMaoDeObra() : BigDecimal.ZERO)
                .observacoes(limparTexto(payload.getObservacoes(), 500))
                .ativo(payload.getAtivo() != null ? payload.getAtivo() : true)
                .build();

        return ResponseEntity.status(HttpStatus.CREATED).body(funcionarioRepository.save(funcionario));
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Funcionario payload) {
        Optional<Funcionario> opt = funcionarioRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (payload.getNome() == null || payload.getNome().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O nome do funcionário é obrigatório."));
        }
        if (payload.getTelefone() == null || payload.getTelefone().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O número de contato do funcionário é obrigatório."));
        }
        if (payload.getValorMaoDeObra() != null && payload.getValorMaoDeObra().compareTo(BigDecimal.ZERO) < 0) {
            return ResponseEntity.badRequest().body(Map.of("message", "O valor da mão de obra não pode ser negativo."));
        }

        String cpfLimpo = limparTexto(payload.getCpf(), 20);
        if (cpfLimpo != null) {
            Optional<Funcionario> existente = funcionarioRepository.findByCpf(cpfLimpo);
            if (existente.isPresent() && !existente.get().getId().equals(id)) {
                return ResponseEntity.badRequest().body(Map.of("message", "Já existe outro funcionário cadastrado com este CPF."));
            }
        }

        Funcionario funcionario = opt.get();
        funcionario.setNome(limparTexto(payload.getNome(), 150));
        funcionario.setCpf(cpfLimpo);
        funcionario.setPix(limparTexto(payload.getPix(), 150));
        funcionario.setTelefone(limparTexto(payload.getTelefone(), 30));
        funcionario.setEndereco(limparTexto(payload.getEndereco(), 250));
        funcionario.setEspecialidade(limparTexto(payload.getEspecialidade(), 120));
        if (payload.getValorMaoDeObra() != null) {
            funcionario.setValorMaoDeObra(payload.getValorMaoDeObra());
        }
        funcionario.setObservacoes(limparTexto(payload.getObservacoes(), 500));
        if (payload.getAtivo() != null) {
            funcionario.setAtivo(payload.getAtivo());
        }

        return ResponseEntity.ok(funcionarioRepository.save(funcionario));
    }

    @PostMapping("/{id}/pagar-pendentes")
    @Transactional
    public ResponseEntity<?> pagarPendentes(@PathVariable Long id) {
        Optional<Funcionario> funcOpt = funcionarioRepository.findById(id);
        if (funcOpt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        List<Orcamento> vinculados = orcamentoRepository.findByFuncionarioId(id);
        int quantidadePaga = 0;
        BigDecimal totalPago = BigDecimal.ZERO;
        LocalDateTime agora = LocalDateTime.now();

        for (Orcamento orc : vinculados) {
            String statusAtual = orc.getStatus() != null ? orc.getStatus().toUpperCase() : "PENDENTE";
            boolean elegivel = "APROVADO".equals(statusAtual) || "CONCLUIDO".equals(statusAtual);
            BigDecimal valor = orc.getValorMaoDeObraFuncionario() != null
                    ? orc.getValorMaoDeObraFuncionario()
                    : BigDecimal.ZERO;
            if (elegivel && valor.compareTo(BigDecimal.ZERO) > 0 && !Boolean.TRUE.equals(orc.getMaoDeObraFuncionarioPaga())) {
                orc.setMaoDeObraFuncionarioPaga(true);
                orc.setDataPagamentoFuncionario(agora);
                orcamentoRepository.save(orc);
                quantidadePaga++;
                totalPago = totalPago.add(valor);
            }
        }

        if (quantidadePaga == 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Não há repasses de mão de obra pendentes para este colaborador."));
        }

        return ResponseEntity.ok(Map.of(
                "funcionarioId", id,
                "quantidadePaga", quantidadePaga,
                "totalPago", totalPago,
                "message", quantidadePaga + " repasse(s) quitado(s) com sucesso."));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> excluir(@PathVariable Long id, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem excluir funcionários."));
        }
        if (!funcionarioRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        // Desvincula o ID das O.S. existentes preservando o nome em 'responsavel'
        List<Orcamento> vinculados = orcamentoRepository.findByFuncionarioId(id);
        for (Orcamento orc : vinculados) {
            orc.setFuncionarioId(null);
            orcamentoRepository.save(orc);
        }

        funcionarioRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private String limparTexto(String valor, int maxLen) {
        if (valor == null) return null;
        String trimmed = valor.trim();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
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
