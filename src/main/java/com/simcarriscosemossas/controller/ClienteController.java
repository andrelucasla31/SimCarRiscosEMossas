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
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.simcarriscosemossas.entity.Cliente;
import com.simcarriscosemossas.entity.Transacao;
import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.entity.enums.TipoTransacao;
import com.simcarriscosemossas.repository.ClienteRepository;
import com.simcarriscosemossas.repository.TransacaoRepository;
import com.simcarriscosemossas.repository.UsuarioRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/clientes")
public class ClienteController {

    @Autowired
    private ClienteRepository clienteRepository;

    @Autowired
    private TransacaoRepository transacaoRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    @GetMapping
    public ResponseEntity<List<Cliente>> listarClientes() {
        List<Cliente> clientes = clienteRepository.findAll();
        return ResponseEntity.ok(clientes);
    }

    @PostMapping
    public ResponseEntity<?> criarCliente(@RequestBody Cliente cliente) {
        if (cliente.getNome() == null || cliente.getNome().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O nome do cliente é obrigatório."));
        }
        if (cliente.getNome().trim().length() > 150) {
            return ResponseEntity.badRequest().body(Map.of("message", "O nome do cliente não pode exceder 150 caracteres."));
        }
        if (cliente.getTelefone() == null || cliente.getTelefone().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O telefone/WhatsApp do cliente é obrigatório."));
        }
        if (cliente.getTelefone().trim().length() > 30) {
            return ResponseEntity.badRequest().body(Map.of("message", "O telefone não pode exceder 30 caracteres."));
        }
        if (cliente.getLimiteCredito() != null && cliente.getLimiteCredito().compareTo(BigDecimal.ZERO) < 0) {
            return ResponseEntity.badRequest().body(Map.of("message", "O limite de crédito não pode ser negativo."));
        }
        if (cliente.getDiaVencimento() != null && (cliente.getDiaVencimento() < 1 || cliente.getDiaVencimento() > 31)) {
            return ResponseEntity.badRequest().body(Map.of("message", "O dia fixo de vencimento deve estar entre 1 e 31."));
        }

        cliente.setNome(cliente.getNome().trim());
        cliente.setTelefone(cliente.getTelefone().trim());

        String cpfSanitizado = limparTexto(cliente.getCpf(), 20);
        if (cpfSanitizado != null) {
            Optional<Cliente> existenteCpf = clienteRepository.findByCpf(cpfSanitizado);
            if (existenteCpf.isPresent()) {
                return ResponseEntity.badRequest().body(Map.of("message", "Já existe um cliente cadastrado com este CPF/CNPJ."));
            }
        }
        cliente.setCpf(cpfSanitizado);
        cliente.setEmail(limparTexto(cliente.getEmail(), 100));
        cliente.setEndereco(limparTexto(cliente.getEndereco(), 250));
        cliente.setVeiculo(limparTexto(cliente.getVeiculo(), 150));
        String placa = limparTexto(cliente.getPlaca(), 20);
        cliente.setPlaca(placa != null ? placa.toUpperCase() : null);
        cliente.setCor(limparTexto(cliente.getCor(), 50));
        cliente.setAnoFabricacao(limparTexto(cliente.getAnoFabricacao(), 20));
        cliente.setObservacoes(limparTexto(cliente.getObservacoes(), 500));

        if (cliente.getLimiteCredito() == null) {
            cliente.setLimiteCredito(BigDecimal.ZERO);
        }
        if (cliente.getCreditoDisponivel() == null) {
            cliente.setCreditoDisponivel(cliente.getLimiteCredito());
        }

        Cliente clienteSalvo = clienteRepository.save(cliente);
        return ResponseEntity.ok(clienteSalvo);
    }

    @PutMapping("/{clienteId}")
    public ResponseEntity<?> atualizarCliente(
            @PathVariable Long clienteId,
            @RequestBody Cliente dadosAtualizados) {
        Optional<Cliente> clienteOptional = clienteRepository.findById(clienteId);
        if (clienteOptional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Cliente cliente = clienteOptional.get();
        if (dadosAtualizados.getNome() != null) {
            if (dadosAtualizados.getNome().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "O nome do cliente não pode ser vazio."));
            }
            cliente.setNome(limparTexto(dadosAtualizados.getNome(), 150));
        }
        if (dadosAtualizados.getTelefone() != null) {
            if (dadosAtualizados.getTelefone().trim().isEmpty()) {
                return ResponseEntity.badRequest().body(Map.of("message", "O telefone do cliente não pode ser vazio."));
            }
            cliente.setTelefone(limparTexto(dadosAtualizados.getTelefone(), 30));
        }
        String cpfSanitizado = limparTexto(dadosAtualizados.getCpf(), 20);
        if (cpfSanitizado != null) {
            Optional<Cliente> existenteCpf = clienteRepository.findByCpf(cpfSanitizado);
            if (existenteCpf.isPresent() && !existenteCpf.get().getId().equals(clienteId)) {
                return ResponseEntity.badRequest().body(Map.of("message", "Já existe outro cliente cadastrado com este CPF/CNPJ."));
            }
        }
        cliente.setCpf(cpfSanitizado);
        cliente.setEmail(limparTexto(dadosAtualizados.getEmail(), 100));
        cliente.setEndereco(limparTexto(dadosAtualizados.getEndereco(), 250));
        cliente.setVeiculo(limparTexto(dadosAtualizados.getVeiculo(), 150));
        String placa = limparTexto(dadosAtualizados.getPlaca(), 20);
        cliente.setPlaca(placa != null ? placa.toUpperCase() : null);
        cliente.setCor(limparTexto(dadosAtualizados.getCor(), 50));
        cliente.setAnoFabricacao(limparTexto(dadosAtualizados.getAnoFabricacao(), 20));
        cliente.setObservacoes(limparTexto(dadosAtualizados.getObservacoes(), 500));

        if (dadosAtualizados.getLimiteCredito() != null) {
            if (dadosAtualizados.getLimiteCredito().compareTo(BigDecimal.ZERO) < 0) {
                return ResponseEntity.badRequest().body(Map.of("message", "O limite de crédito não pode ser negativo."));
            }
            cliente.setLimiteCredito(dadosAtualizados.getLimiteCredito());
            BigDecimal saldoAtual = cliente.getSaldoDevedor();
            cliente.setCreditoDisponivel(dadosAtualizados.getLimiteCredito().subtract(saldoAtual));
        }
        if (dadosAtualizados.getDiaVencimento() != null && (dadosAtualizados.getDiaVencimento() < 1 || dadosAtualizados.getDiaVencimento() > 31)) {
            return ResponseEntity.badRequest().body(Map.of("message", "O dia fixo de vencimento deve estar entre 1 e 31."));
        }
        cliente.setDataPagamento(dadosAtualizados.getDataPagamento());
        cliente.setDiaVencimento(dadosAtualizados.getDiaVencimento());
        return ResponseEntity.ok(clienteRepository.save(cliente));
    }

    @PutMapping("/{clienteId}/vencimento")
    public ResponseEntity<?> atualizarVencimento(
            @PathVariable Long clienteId,
            @RequestBody Cliente dadosVencimento) {
        Optional<Cliente> clienteOptional = clienteRepository.findById(clienteId);
        if (clienteOptional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        if (dadosVencimento.getDiaVencimento() != null && (dadosVencimento.getDiaVencimento() < 1 || dadosVencimento.getDiaVencimento() > 31)) {
            return ResponseEntity.badRequest().body(Map.of("message", "O dia fixo de vencimento deve estar entre 1 e 31."));
        }

        Cliente cliente = clienteOptional.get();
        cliente.setDataPagamento(dadosVencimento.getDataPagamento());
        cliente.setDiaVencimento(dadosVencimento.getDiaVencimento());
        return ResponseEntity.ok(clienteRepository.save(cliente));
    }

    @DeleteMapping("/{clienteId}")
    public ResponseEntity<?> deletarCliente(@PathVariable Long clienteId, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem excluir clientes do sistema."));
        }

        if (!clienteRepository.existsById(clienteId)) {
            return ResponseEntity.notFound().build();
        }

        clienteRepository.deleteById(clienteId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{clienteId}/transacoes")
    public ResponseEntity<?> adicionarTransacao(
            @PathVariable Long clienteId,
            @RequestBody Transacao transacao,
            HttpSession session) {

        if (transacao.getValor() == null || transacao.getValor().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().body(Map.of("message", "O valor da transação deve ser positivo e maior que zero."));
        }

        Optional<Cliente> clienteOptional = clienteRepository.findById(clienteId);
        if (clienteOptional.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Cliente cliente = clienteOptional.get();

        if (transacao.getTipo() == TipoTransacao.DEBT) {
            BigDecimal limite = cliente.getLimiteCredito() != null ? cliente.getLimiteCredito() : BigDecimal.ZERO;
            BigDecimal saldoAtual = cliente.getSaldoDevedor();
            BigDecimal valor = transacao.getValor();
            BigDecimal novoSaldo = saldoAtual.add(valor);

            // Se limite for maior que zero e novo saldo ultrapassar o limite, bloqueia a compra
            if (limite.compareTo(BigDecimal.ZERO) > 0 && novoSaldo.compareTo(limite) > 0) {
                BigDecimal disponivel = limite.subtract(saldoAtual);
                if (disponivel.compareTo(BigDecimal.ZERO) < 0) {
                    disponivel = BigDecimal.ZERO;
                }
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "LIMITE_EXCEDIDO",
                    "message", String.format("Limite de crédito excedido! Limite: R$ %.2f, Saldo devedor atual: R$ %.2f, Disponível: R$ %.2f",
                            limite, saldoAtual, disponivel)
                ));
            }
        } else if (transacao.getTipo() == TipoTransacao.PAYMENT) {
            BigDecimal saldoAtual = cliente.getSaldoDevedor();
            if (saldoAtual.compareTo(BigDecimal.ZERO) <= 0) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "SEM_DEBITO",
                    "message", "Este cliente não possui débitos pendentes. Não é permitido acumular saldo positivo."
                ));
            }
            if (transacao.getValor().compareTo(saldoAtual) > 0) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "VALOR_EXCEDE_DEBITO",
                    "message", String.format("O valor do pagamento (R$ %.2f) não pode ultrapassar o saldo devedor atual (R$ %.2f). Não é permitido acumular saldo positivo.",
                            transacao.getValor(), saldoAtual)
                ));
            }
        }

        // Sanitização de forma de pagamento (Dinheiro, Pix, Crédito, Débito, Transferência)
        if (transacao.getTipo() == TipoTransacao.PAYMENT) {
            String fp = transacao.getFormaPagamento();
            if (fp != null && !fp.isBlank()) {
                fp = fp.trim().toUpperCase();
                if (!fp.equals("PIX") && !fp.equals("CREDITO") && !fp.equals("DEBITO")
                        && !fp.equals("DINHEIRO") && !fp.equals("TRANSFERENCIA") && !fp.equals("TICKET")) {
                    fp = "DINHEIRO";
                }
            } else {
                fp = "DINHEIRO";
            }
            transacao.setFormaPagamento(fp);
        } else {
            transacao.setFormaPagamento(null);
        }

        // Sanitização de descrição
        if (transacao.getDescricao() != null) {
            String desc = transacao.getDescricao().trim();
            if (desc.length() > 255) {
                desc = desc.substring(0, 255);
            }
            transacao.setDescricao(desc);
        }

        // Auditoria: capturar quem realizou a operação
        Long usuarioId = (Long) session.getAttribute("usuario-autenticado");
        if (usuarioId != null) {
            Usuario u = usuarioRepository.findById(usuarioId).orElse(null);
            if (u != null) {
                transacao.setOperador(u.getNome() != null && !u.getNome().isBlank() ? u.getNome() : u.getUsuario());
            } else {
                transacao.setOperador("Operador #" + usuarioId);
            }
        } else {
            transacao.setOperador("Sistema");
        }

        if (transacao.getDataRegistro() == null) {
            transacao.setDataRegistro(LocalDateTime.now());
        }

        transacao.setCliente(cliente);
        Transacao transacaoSalva = transacaoRepository.save(transacao);

        // Atualiza creditoDisponivel do cliente
        if (cliente.getLimiteCredito() != null) {
            BigDecimal novoSaldoAtualizado = cliente.getSaldoDevedor();
            cliente.setCreditoDisponivel(cliente.getLimiteCredito().subtract(novoSaldoAtualizado));
            clienteRepository.save(cliente);
        }

        return ResponseEntity.ok(transacaoSalva);
    }

    @DeleteMapping("/transacoes/{transacaoId}")
    public ResponseEntity<?> deletarTransacao(@PathVariable Long transacaoId, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem excluir lançamentos do histórico financeiro."));
        }

        if (!transacaoRepository.existsById(transacaoId)) {
            return ResponseEntity.notFound().build();
        }

        transacaoRepository.deleteById(transacaoId);
        return ResponseEntity.noContent().build();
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

    private String limparTexto(String valor, int maxLen) {
        if (valor == null) return null;
        String trimmed = valor.trim();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }
}
