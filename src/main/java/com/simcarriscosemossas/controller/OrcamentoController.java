package com.simcarriscosemossas.controller;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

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

import com.simcarriscosemossas.entity.Cliente;
import com.simcarriscosemossas.entity.Funcionario;
import com.simcarriscosemossas.entity.Orcamento;
import com.simcarriscosemossas.entity.OrcamentoItem;
import com.simcarriscosemossas.entity.Transacao;
import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.entity.enums.TipoTransacao;
import com.simcarriscosemossas.repository.ClienteRepository;
import com.simcarriscosemossas.repository.FuncionarioRepository;
import com.simcarriscosemossas.repository.OrcamentoRepository;
import com.simcarriscosemossas.repository.TransacaoRepository;
import com.simcarriscosemossas.repository.UsuarioRepository;

import jakarta.servlet.http.HttpSession;

@RestController
@RequestMapping("/api/orcamentos")
public class OrcamentoController {

    private static final Set<String> STATUS_VALIDOS = Set.of("PENDENTE", "APROVADO", "CONCLUIDO", "CANCELADO");

    @Autowired
    private OrcamentoRepository orcamentoRepository;

    @Autowired
    private ClienteRepository clienteRepository;

    @Autowired
    private FuncionarioRepository funcionarioRepository;

    @Autowired
    private TransacaoRepository transacaoRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Value("${app.admin.username:admin}")
    private String adminUsername;

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<List<Orcamento>> listarTodos() {
        return ResponseEntity.ok(orcamentoRepository.findAll());
    }

    @GetMapping("/proximo-numero")
    public ResponseEntity<Map<String, Object>> obterProximoNumero() {
        int proximo = (orcamentoRepository.findMaxNumero() != null ? orcamentoRepository.findMaxNumero() : 0) + 1;
        return ResponseEntity.ok(Map.of(
                "proximoNumero", proximo,
                "formatado", String.format("%04d", proximo)
        ));
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<?> obterPorId(@PathVariable Long id) {
        Optional<Orcamento> opt = orcamentoRepository.findByIdWithItens(id);
        return opt.<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping
    @Transactional
    public ResponseEntity<?> criar(@RequestBody Orcamento payload, HttpSession session) {
        if (payload.getClienteNome() == null || payload.getClienteNome().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O nome do cliente é obrigatório."));
        }

        Orcamento orcamento = new Orcamento();
        Integer proximoNumero = (orcamentoRepository.findMaxNumero() != null ? orcamentoRepository.findMaxNumero() : 0) + 1;
        if (payload.getNumero() != null && payload.getNumero() > 0 && !orcamentoRepository.existsByNumero(payload.getNumero())) {
            orcamento.setNumero(payload.getNumero());
        } else {
            orcamento.setNumero(proximoNumero);
        }

        aplicarCampos(orcamento, payload);
        String operador = resolverOperador(session);
        orcamento.setOperador(operador);

        Orcamento salvo = orcamentoRepository.save(orcamento);

        boolean querPago = Boolean.TRUE.equals(payload.getPago());
        if (deveLancarNoFinanceiro(salvo) || querPago) {
            garantirLancamentoFinanceiro(salvo, operador);
            if (querPago && !Boolean.TRUE.equals(salvo.getPago())) {
                garantirPagamentoFinanceiro(salvo, payload.getFormaPagamentoRecebida(), operador);
            }
            salvo = orcamentoRepository.save(salvo);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(salvo);
    }

    @PutMapping("/{id}")
    @Transactional
    public ResponseEntity<?> atualizar(@PathVariable Long id, @RequestBody Orcamento payload, HttpSession session) {
        Optional<Orcamento> opt = orcamentoRepository.findByIdWithItens(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        if (payload.getClienteNome() == null || payload.getClienteNome().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "O nome do cliente é obrigatório."));
        }

        Orcamento orcamento = opt.get();
        boolean jaEstavaPago = Boolean.TRUE.equals(orcamento.getPago());
        aplicarCampos(orcamento, payload);

        String operador = resolverOperador(session);
        boolean querPago = Boolean.TRUE.equals(payload.getPago());
        if (deveLancarNoFinanceiro(orcamento) || (querPago && !jaEstavaPago)) {
            garantirLancamentoFinanceiro(orcamento, operador);
            if (querPago && !jaEstavaPago) {
                garantirPagamentoFinanceiro(orcamento, payload.getFormaPagamentoRecebida(), operador);
            }
        }

        Orcamento salvo = orcamentoRepository.save(orcamento);
        return ResponseEntity.ok(salvo);
    }

    @PutMapping("/{id}/status")
    @Transactional
    public ResponseEntity<?> atualizarStatus(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpSession session) {
        Optional<Orcamento> opt = orcamentoRepository.findByIdWithItens(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        String novoStatus = normalizarStatus(body != null ? body.get("status") : null);
        Orcamento orcamento = opt.get();
        orcamento.setStatus(novoStatus);

        if (deveLancarNoFinanceiro(orcamento)) {
            garantirLancamentoFinanceiro(orcamento, resolverOperador(session));
        }

        return ResponseEntity.ok(orcamentoRepository.save(orcamento));
    }

    @PostMapping("/{id}/lancar-financeiro")
    @Transactional
    public ResponseEntity<?> lancarNoFinanceiro(@PathVariable Long id, HttpSession session) {
        Optional<Orcamento> opt = orcamentoRepository.findByIdWithItens(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Orcamento orcamento = opt.get();
        if (Boolean.TRUE.equals(orcamento.getLancadoFinanceiro())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Este orçamento/O.S. já foi lançado no financeiro do cliente."));
        }
        if (orcamento.getTotalGeral() == null || orcamento.getTotalGeral().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "O valor total da O.S. deve ser maior que zero para lançar no financeiro."));
        }

        Transacao transacaoSalva = garantirLancamentoFinanceiro(orcamento, resolverOperador(session));
        if ("PENDENTE".equalsIgnoreCase(orcamento.getStatus())) {
            orcamento.setStatus("APROVADO");
        }
        Orcamento orcamentoSalvo = orcamentoRepository.save(orcamento);

        Cliente cliente = orcamentoSalvo.getClienteId() != null
                ? clienteRepository.findById(orcamentoSalvo.getClienteId()).orElse(null)
                : null;

        return ResponseEntity.ok(Map.of(
                "orcamento", orcamentoSalvo,
                "transacao", transacaoSalva,
                "clienteId", cliente != null ? cliente.getId() : orcamentoSalvo.getClienteId(),
                "clienteNome", cliente != null ? cliente.getNome() : orcamentoSalvo.getClienteNome()
        ));
    }

    @PostMapping("/{id}/registrar-pagamento")
    @Transactional
    public ResponseEntity<?> registrarPagamento(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            HttpSession session) {
        Optional<Orcamento> opt = orcamentoRepository.findByIdWithItens(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }

        Orcamento orcamento = opt.get();
        if (Boolean.TRUE.equals(orcamento.getPago())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Esta O.S. já foi marcada como paga."));
        }
        if (orcamento.getTotalGeral() == null || orcamento.getTotalGeral().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "O valor total da O.S. deve ser maior que zero para registrar o pagamento."));
        }

        String operador = resolverOperador(session);
        String formaPgto = body != null ? body.get("formaPagamento") : null;

        if (!Boolean.TRUE.equals(orcamento.getLancadoFinanceiro())) {
            garantirLancamentoFinanceiro(orcamento, operador);
        }
        if ("PENDENTE".equalsIgnoreCase(orcamento.getStatus())) {
            orcamento.setStatus("APROVADO");
        }

        Transacao pagamentoSalvo = garantirPagamentoFinanceiro(orcamento, formaPgto, operador);
        Orcamento orcamentoSalvo = orcamentoRepository.save(orcamento);

        return ResponseEntity.ok(Map.of(
                "orcamento", orcamentoSalvo,
                "pagamentoRegistrado", pagamentoSalvo != null,
                "clienteId", orcamentoSalvo.getClienteId(),
                "clienteNome", orcamentoSalvo.getClienteNome()
        ));
    }

    @PostMapping("/{id}/pagar-funcionario")
    @Transactional
    public ResponseEntity<?> pagarMaoDeObraFuncionario(@PathVariable Long id) {
        Optional<Orcamento> opt = orcamentoRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Orcamento orcamento = opt.get();
        if (orcamento.getFuncionarioId() == null) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Esta O.S. não possui colaborador vinculado."));
        }
        String statusAtual = orcamento.getStatus() != null ? orcamento.getStatus().toUpperCase() : "PENDENTE";
        if (!"APROVADO".equals(statusAtual) && !"CONCLUIDO".equals(statusAtual)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Somente O.S. aprovadas ou concluídas geram repasse de mão de obra ao colaborador."));
        }
        BigDecimal valorMaoDeObra = orcamento.getValorMaoDeObraFuncionario() != null
                ? orcamento.getValorMaoDeObraFuncionario()
                : BigDecimal.ZERO;
        if (valorMaoDeObra.compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Esta O.S. não possui valor de mão de obra informado para o colaborador."));
        }
        if (Boolean.TRUE.equals(orcamento.getMaoDeObraFuncionarioPaga())) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "A mão de obra desta O.S. já foi marcada como paga ao colaborador."));
        }

        orcamento.setMaoDeObraFuncionarioPaga(true);
        orcamento.setDataPagamentoFuncionario(LocalDateTime.now());
        return ResponseEntity.ok(orcamentoRepository.save(orcamento));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<?> excluir(@PathVariable Long id, HttpSession session) {
        if (!isAdmin(session)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Apenas administradores podem excluir orçamentos."));
        }
        if (!orcamentoRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }
        orcamentoRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private boolean deveLancarNoFinanceiro(Orcamento orcamento) {
        if (orcamento == null || Boolean.TRUE.equals(orcamento.getLancadoFinanceiro())) {
            return false;
        }
        if (orcamento.getTotalGeral() == null || orcamento.getTotalGeral().compareTo(BigDecimal.ZERO) <= 0) {
            return false;
        }
        String st = orcamento.getStatus() != null ? orcamento.getStatus().toUpperCase() : "PENDENTE";
        return "APROVADO".equals(st) || "CONCLUIDO".equals(st);
    }

    private Cliente resolverOuCriarClienteParaOrcamento(Orcamento orcamento) {
        Cliente cliente = null;
        if (orcamento.getClienteId() != null) {
            cliente = clienteRepository.findById(orcamento.getClienteId()).orElse(null);
        }
        if (cliente == null) {
            cliente = Cliente.builder()
                    .nome(limitar(orcamento.getClienteNome(), 150))
                    .telefone(orcamento.getClienteTelefone() != null && !orcamento.getClienteTelefone().isBlank()
                            ? limitar(orcamento.getClienteTelefone(), 30)
                            : "Não informado")
                    .endereco(limitar(orcamento.getClienteEndereco(), 250))
                    .veiculo(limitar(orcamento.getVeiculo(), 150))
                    .placa(orcamento.getPlaca() != null ? limitar(orcamento.getPlaca().toUpperCase(), 20) : null)
                    .cor(limitar(orcamento.getCor(), 50))
                    .anoFabricacao(limitar(orcamento.getAnoFabricacao(), 20))
                    .limiteCredito(BigDecimal.ZERO)
                    .creditoDisponivel(BigDecimal.ZERO)
                    .build();
            cliente = clienteRepository.save(cliente);
        }
        orcamento.setClienteId(cliente.getId());
        return cliente;
    }

    private Transacao garantirLancamentoFinanceiro(Orcamento orcamento, String operador) {
        if (Boolean.TRUE.equals(orcamento.getLancadoFinanceiro())) {
            return null;
        }
        if (orcamento.getTotalGeral() == null || orcamento.getTotalGeral().compareTo(BigDecimal.ZERO) <= 0) {
            return null;
        }

        Cliente cliente = resolverOuCriarClienteParaOrcamento(orcamento);

        String veiculoInfo = "";
        if (orcamento.getVeiculo() != null && !orcamento.getVeiculo().isBlank()) {
            veiculoInfo = " - " + orcamento.getVeiculo();
            if (orcamento.getPlaca() != null && !orcamento.getPlaca().isBlank()) {
                veiculoInfo += " (" + orcamento.getPlaca() + ")";
            }
        }
        String descricao = limitar(String.format("O.S. #%04d%s", orcamento.getNumero(), veiculoInfo), 255);

        Transacao transacao = new Transacao(TipoTransacao.DEBT, orcamento.getTotalGeral(), descricao, cliente);
        transacao.setOperador(operador);
        transacao.setDataRegistro(LocalDateTime.now());
        Transacao transacaoSalva = transacaoRepository.save(transacao);
        if (cliente.getHistorico() != null) {
            cliente.getHistorico().add(transacaoSalva);
        }

        if (cliente.getLimiteCredito() != null && cliente.getLimiteCredito().compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal novoSaldo = cliente.getSaldoDevedor();
            cliente.setCreditoDisponivel(cliente.getLimiteCredito().subtract(novoSaldo));
            clienteRepository.save(cliente);
        }

        orcamento.setLancadoFinanceiro(true);
        return transacaoSalva;
    }

    private Transacao garantirPagamentoFinanceiro(Orcamento orcamento, String formaPagamento, String operador) {
        Cliente cliente = resolverOuCriarClienteParaOrcamento(orcamento);
        String fp = normalizarFormaPagamento(formaPagamento);

        BigDecimal saldoAtual = cliente.getSaldoDevedor();
        BigDecimal valorTotal = orcamento.getTotalGeral() != null ? orcamento.getTotalGeral() : BigDecimal.ZERO;
        BigDecimal valorPagar = saldoAtual.min(valorTotal);

        Transacao pagamentoSalvo = null;
        if (valorPagar.compareTo(BigDecimal.ZERO) > 0) {
            String descricao = limitar(String.format("Pagamento O.S. #%04d", orcamento.getNumero()), 255);
            Transacao pagamento = new Transacao(TipoTransacao.PAYMENT, valorPagar, descricao, cliente);
            pagamento.setFormaPagamento(fp);
            pagamento.setOperador(operador);
            pagamento.setDataRegistro(LocalDateTime.now());
            pagamentoSalvo = transacaoRepository.save(pagamento);
            if (cliente.getHistorico() != null) {
                cliente.getHistorico().add(pagamentoSalvo);
            }

            if (cliente.getLimiteCredito() != null && cliente.getLimiteCredito().compareTo(BigDecimal.ZERO) > 0) {
                BigDecimal novoSaldo = cliente.getSaldoDevedor();
                cliente.setCreditoDisponivel(cliente.getLimiteCredito().subtract(novoSaldo));
                clienteRepository.save(cliente);
            }
        }

        orcamento.setPago(true);
        orcamento.setFormaPagamentoRecebida(fp);
        orcamento.setDataPagamento(LocalDateTime.now());
        return pagamentoSalvo;
    }

    private String normalizarFormaPagamento(String formaPagamento) {
        if (formaPagamento == null || formaPagamento.isBlank()) {
            return "DINHEIRO";
        }
        String fp = formaPagamento.trim().toUpperCase();
        if (fp.equals("PIX") || fp.equals("CREDITO") || fp.equals("DEBITO")
                || fp.equals("DINHEIRO") || fp.equals("TRANSFERENCIA")) {
            return fp;
        }
        return "DINHEIRO";
    }

    private void aplicarCampos(Orcamento destino, Orcamento origem) {
        destino.setClienteId(origem.getClienteId());
        destino.setClienteNome(limitar(origem.getClienteNome(), 150));
        destino.setClienteTelefone(limitar(origem.getClienteTelefone(), 30));
        destino.setClienteEndereco(limitar(origem.getClienteEndereco(), 250));
        destino.setVeiculo(limitar(origem.getVeiculo(), 150));
        destino.setPlaca(origem.getPlaca() != null ? limitar(origem.getPlaca().toUpperCase(), 20) : null);
        destino.setCor(limitar(origem.getCor(), 50));
        destino.setAnoFabricacao(limitar(origem.getAnoFabricacao(), 20));
        destino.setQuilometragem(limitar(origem.getQuilometragem(), 30));
        destino.setFuncionarioId(origem.getFuncionarioId());

        Funcionario funcVinculado = null;
        if (origem.getFuncionarioId() != null) {
            funcVinculado = funcionarioRepository.findById(origem.getFuncionarioId()).orElse(null);
        }

        String respNome = limitar(origem.getResponsavel(), 100);
        if (funcVinculado != null && (respNome == null || respNome.isBlank())) {
            respNome = limitar(funcVinculado.getNome(), 100);
        }
        destino.setResponsavel(respNome);

        if (origem.getValorMaoDeObraFuncionario() != null) {
            destino.setValorMaoDeObraFuncionario(valorNaoNegativo(origem.getValorMaoDeObraFuncionario()));
        } else if (funcVinculado != null && (destino.getValorMaoDeObraFuncionario() == null
                || destino.getValorMaoDeObraFuncionario().compareTo(BigDecimal.ZERO) == 0)) {
            destino.setValorMaoDeObraFuncionario(valorNaoNegativo(funcVinculado.getValorMaoDeObra()));
        } else if (destino.getValorMaoDeObraFuncionario() == null) {
            destino.setValorMaoDeObraFuncionario(BigDecimal.ZERO);
        }

        if (origem.getLancadoFinanceiro() != null && destino.getId() == null) {
            destino.setLancadoFinanceiro(origem.getLancadoFinanceiro());
        }
        if (destino.getMaoDeObraFuncionarioPaga() == null) {
            destino.setMaoDeObraFuncionarioPaga(false);
        }
        if (destino.getPago() == null) {
            destino.setPago(false);
        }

        destino.setDataEntrada(origem.getDataEntrada());
        destino.setDataRetirada(origem.getDataRetirada());
        destino.setServicosTerceiros(valorNaoNegativo(origem.getServicosTerceiros()));
        destino.setMaterialUsado(valorNaoNegativo(origem.getMaterialUsado()));
        destino.setMaoDeObra(valorNaoNegativo(origem.getMaoDeObra()));
        destino.setFormaPagamento(limitar(origem.getFormaPagamento(), 100));
        destino.setValidadeDias(origem.getValidadeDias() != null && origem.getValidadeDias() > 0 ? origem.getValidadeDias() : 30);
        destino.setStatus(normalizarStatus(origem.getStatus()));
        destino.setObservacoes(limitar(origem.getObservacoes(), 500));

        if (destino.getItens() == null) {
            destino.setItens(new ArrayList<>());
        } else {
            destino.getItens().clear();
        }

        if (origem.getItens() != null) {
            int idx = 0;
            for (OrcamentoItem itemOrigem : origem.getItens()) {
                if (itemOrigem == null) continue;
                String desc = itemOrigem.getDescricao() != null ? itemOrigem.getDescricao().trim() : "";
                BigDecimal val = valorNaoNegativo(itemOrigem.getValor());
                if (desc.isEmpty() && val.compareTo(BigDecimal.ZERO) == 0) {
                    continue;
                }
                OrcamentoItem novoItem = OrcamentoItem.builder()
                        .descricao(desc.isEmpty() ? "Serviço" : limitar(desc, 255))
                        .valor(val)
                        .ordem(idx++)
                        .orcamento(destino)
                        .build();
                destino.getItens().add(novoItem);
            }
        }

        destino.recalcularTotalGeral();
    }

    private BigDecimal valorNaoNegativo(BigDecimal valor) {
        if (valor == null || valor.compareTo(BigDecimal.ZERO) < 0) {
            return BigDecimal.ZERO;
        }
        return valor;
    }

    private String limitar(String s, int max) {
        if (s == null) return null;
        String trimmed = s.trim();
        if (trimmed.isEmpty()) return null;
        return trimmed.length() > max ? trimmed.substring(0, max) : trimmed;
    }

    private String normalizarStatus(String status) {
        if (status == null || status.isBlank()) return "PENDENTE";
        String upper = status.trim().toUpperCase();
        return STATUS_VALIDOS.contains(upper) ? upper : "PENDENTE";
    }

    private String resolverOperador(HttpSession session) {
        if (session == null) return "Sistema";
        Long usuarioId = (Long) session.getAttribute("usuario-autenticado");
        if (usuarioId != null) {
            Usuario u = usuarioRepository.findById(usuarioId).orElse(null);
            if (u != null) {
                return (u.getNome() != null && !u.getNome().isBlank()) ? u.getNome() : u.getUsuario();
            }
            return "Operador #" + usuarioId;
        }
        return "Sistema";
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
