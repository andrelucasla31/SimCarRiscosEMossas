package com.simcarriscosemossas.service;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.simcarriscosemossas.entity.Cliente;
import com.simcarriscosemossas.entity.ConfiguracaoLoja;
import com.simcarriscosemossas.entity.Funcionario;
import com.simcarriscosemossas.entity.Orcamento;
import com.simcarriscosemossas.entity.OrcamentoItem;
import com.simcarriscosemossas.entity.Transacao;
import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.entity.enums.TipoTransacao;
import com.simcarriscosemossas.repository.ClienteRepository;
import com.simcarriscosemossas.repository.ConfiguracaoLojaRepository;
import com.simcarriscosemossas.repository.FuncionarioRepository;
import com.simcarriscosemossas.repository.OrcamentoRepository;
import com.simcarriscosemossas.repository.TransacaoRepository;
import com.simcarriscosemossas.repository.UsuarioRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;

import jakarta.mail.internet.MimeMessage;

@Service
public class BackupService {

    private static final Logger log = LoggerFactory.getLogger(BackupService.class);
    private static final DateTimeFormatter FORMATO_DATA_HORA = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss");
    private static final DateTimeFormatter FORMATO_ARQUIVO = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");

    @Autowired
    private ClienteRepository clienteRepository;

    @Autowired
    private TransacaoRepository transacaoRepository;

    @Autowired
    private ConfiguracaoLojaRepository configuracaoLojaRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private OrcamentoRepository orcamentoRepository;

    @Autowired
    private FuncionarioRepository funcionarioRepository;

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Value("${app.backup.enabled:true}")
    private boolean backupEnabled;

    @Value("${app.backup.email.to:}")
    private String defaultEmailTo;

    @Value("${spring.mail.username:}")
    private String mailSenderUsername;

    @Value("${spring.mail.password:}")
    private String mailSenderPassword;

    private LocalDateTime ultimoBackupData;
    private String ultimoBackupStatus = "NENHUM";
    private String ultimoBackupMensagem = "Nenhum backup executado ainda nesta sessão.";

    private final ObjectMapper objectMapper;

    public BackupService() {
        this.objectMapper = new ObjectMapper();
        this.objectMapper.registerModule(new JavaTimeModule());
        this.objectMapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    /**
     * Execução automática diária às 02:00 da manhã (Fuso horário de Brasília).
     */
    @Scheduled(cron = "${app.backup.cron:0 0 2 * * ?}", zone = "America/Sao_Paulo")
    public void executarBackupDiarioAgendado() {
        if (!backupEnabled) {
            log.info("[Backup] Rotina automática desativada por configuração (app.backup.enabled=false).");
            return;
        }

        log.info("[Backup] Iniciando rotina agendada diária das 02:00...");
        try {
            Map<String, Object> resultado = enviarBackupPorEmailManual(null);
            log.info("[Backup] Conclusão da rotina diária: {}", resultado.get("mensagem"));
        } catch (Exception e) {
            log.error("[Backup] Erro inesperado na rotina diária: {}", e.getMessage(), e);
        }
    }

    /**
     * Monta o mapa completo com todos os dados do sistema.
     */
    public Map<String, Object> gerarDadosCompletosBackup() {
        List<Cliente> clientes = clienteRepository.findAll();
        ConfiguracaoLoja loja = configuracaoLojaRepository.findAll().stream().findFirst().orElse(null);
        List<Usuario> usuarios = usuarioRepository.findAll();
        List<Orcamento> orcamentos = orcamentoRepository.findAll();
        List<Funcionario> funcionarios = funcionarioRepository.findAllByOrderByNomeAsc();

        BigDecimal totalSaldoDevedor = BigDecimal.ZERO;
        int totalTransacoes = 0;
        int totalClientesComDebito = 0;

        for (Cliente c : clientes) {
            BigDecimal saldo = c.getSaldoDevedor();
            if (saldo.compareTo(BigDecimal.ZERO) > 0) {
                totalSaldoDevedor = totalSaldoDevedor.add(saldo);
                totalClientesComDebito++;
            }
            if (c.getHistorico() != null) {
                totalTransacoes += c.getHistorico().size();
            }
        }

        Map<String, Object> estatisticas = new HashMap<>();
        estatisticas.put("totalClientes", clientes.size());
        estatisticas.put("totalClientesComDebito", totalClientesComDebito);
        estatisticas.put("totalTransacoes", totalTransacoes);
        estatisticas.put("totalSaldoDevedor", totalSaldoDevedor);
        estatisticas.put("totalOrcamentos", orcamentos.size());
        estatisticas.put("dataGeracaoFormatada", LocalDateTime.now().format(FORMATO_DATA_HORA));

        // Usuários mapeados com segurança (mantendo hash para restauração)
        List<Map<String, Object>> usuariosExport = new ArrayList<>();
        for (Usuario u : usuarios) {
            Map<String, Object> uMap = new HashMap<>();
            uMap.put("id", u.getId());
            uMap.put("nome", u.getNome());
            uMap.put("usuario", u.getUsuario());
            uMap.put("senha", u.getSenha());
            uMap.put("administrador", u.getAdministrador());
            uMap.put("ativo", u.getAtivo());
            uMap.put("dataRegistro", u.getDataRegistro());
            usuariosExport.add(uMap);
        }

        Map<String, Object> backup = new HashMap<>();
        backup.put("versao", "1.0");
        backup.put("sistema", "SIM CAR RISCOS E MOSSAS");
        backup.put("dataGeracao", LocalDateTime.now().toString());
        backup.put("estatisticas", estatisticas);
        backup.put("loja", loja);
        backup.put("usuarios", usuariosExport);
        backup.put("clientes", clientes);
        backup.put("funcionarios", funcionarios);
        backup.put("orcamentos", orcamentos);

        return backup;
    }

    /**
     * Retorna o arquivo de backup serializado em bytes (JSON formatado UTF-8).
     */
    public byte[] gerarBackupJsonBytes() throws Exception {
        Map<String, Object> dados = gerarDadosCompletosBackup();
        return objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(dados);
    }

    /**
     * Realiza o envio do backup para o e-mail cadastrado ou fornecido.
     */
    public Map<String, Object> enviarBackupPorEmailManual(String emailDestinoSobrescrito) {
        LocalDateTime agora = LocalDateTime.now();
        this.ultimoBackupData = agora;

        ConfiguracaoLoja loja = configuracaoLojaRepository.findAll().stream().findFirst().orElse(null);
        String destinatario = (emailDestinoSobrescrito != null && !emailDestinoSobrescrito.isBlank())
                ? emailDestinoSobrescrito.trim()
                : (loja != null && loja.getEmailBackup() != null && !loja.getEmailBackup().isBlank())
                ? loja.getEmailBackup().trim()
                : defaultEmailTo != null ? defaultEmailTo.trim() : "";

        if (destinatario.isBlank()) {
            this.ultimoBackupStatus = "ERRO";
            this.ultimoBackupMensagem = "E-mail de destino não configurado! Defina nas configurações de backup ou na variável BACKUP_EMAIL_TO.";
            log.warn("[Backup] Falha: {}", this.ultimoBackupMensagem);
            return Map.of("sucesso", false, "mensagem", this.ultimoBackupMensagem);
        }

        if (mailSender == null || mailSenderUsername == null || mailSenderUsername.isBlank()
                || mailSenderPassword == null || mailSenderPassword.isBlank()) {
            this.ultimoBackupStatus = "ERRO";
            this.ultimoBackupMensagem = "Serviço de envio de e-mail não autenticado. Configure MAIL_USERNAME e MAIL_PASSWORD no servidor.";
            log.warn("[Backup] Falha: {}", this.ultimoBackupMensagem);
            return Map.of("sucesso", false, "mensagem", this.ultimoBackupMensagem);
        }

        try {
            if (mailSender instanceof org.springframework.mail.javamail.JavaMailSenderImpl impl) {
                if (impl.getPassword() != null && impl.getPassword().contains(" ")) {
                    impl.setPassword(impl.getPassword().replace(" ", ""));
                }
            }

            byte[] jsonBytes = gerarBackupJsonBytes();
            Map<String, Object> dados = gerarDadosCompletosBackup();
            @SuppressWarnings("unchecked")
            Map<String, Object> stats = (Map<String, Object>) dados.get("estatisticas");

            String nomeLoja = loja != null && loja.getNomeLoja() != null && !loja.getNomeLoja().isBlank()
                    ? loja.getNomeLoja()
                    : "SIM CAR RISCOS E MOSSAS";

            String dataHoraStr = agora.format(FORMATO_DATA_HORA);
            String nomeArquivo = "backup-simcar-" + agora.format(FORMATO_ARQUIVO) + ".json";

            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(mailSenderUsername, nomeLoja + " - Backup Automático");
            helper.setTo(destinatario);
            helper.setSubject("📦 Backup de Segurança (" + dataHoraStr + ") - " + nomeLoja);

            String corpoHtml = String.format("""
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
                    <div style="background-color: #0f172a; padding: 18px 24px; border-radius: 8px; color: #ffffff; text-align: center;">
                        <h2 style="margin: 0; font-size: 20px; color: #38bdf8;">🚗 %s</h2>
                        <p style="margin: 6px 0 0; font-size: 13px; color: #94a3b8;">Cópia de Segurança do Banco de Dados</p>
                    </div>

                    <div style="padding: 20px 0;">
                        <p style="font-size: 14px; color: #334155;">Olá, este é o backup automático dos registros de clientes, serviços e histórico financeiro.</p>
                        
                        <div style="background-color: #ffffff; padding: 16px; border-radius: 8px; border: 1px solid #cbd5e1; margin: 16px 0;">
                            <h3 style="margin: 0 0 12px; font-size: 15px; color: #1e293b; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px;">📊 Resumo dos Dados</h3>
                            <ul style="list-style: none; padding: 0; margin: 0; font-size: 14px; color: #475569; line-height: 1.8;">
                                <li>📅 <b>Data e Hora:</b> %s</li>
                                <li>👥 <b>Total de Clientes:</b> %s (com débito: %s)</li>
                                <li>💳 <b>Lançamentos Financeiros:</b> %s transações</li>
                                <li>💰 <b>Saldo Devedor Total:</b> <span style="color: #e11d48; font-weight: bold;">R$ %.2f</span></li>
                            </ul>
                        </div>

                        <div style="background-color: #ecfdf5; border-left: 4px solid #10b981; padding: 12px 16px; border-radius: 4px; margin-bottom: 16px;">
                            <p style="margin: 0; font-size: 13px; color: #065f46;">
                                <b>✅ Arquivo em Anexo:</b> <code>%s</code><br/>
                                Guarde este e-mail. Em caso de pane ou troca de servidor, basta carregar este arquivo na tela de restauração do sistema para recuperar 100%% dos dados.
                            </p>
                        </div>
                    </div>

                    <div style="text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 14px;">
                        SIM CAR RISCOS E MOSSAS &bull; Rotina Diária Automática às 02:00
                    </div>
                </div>
                """,
                    nomeLoja,
                    dataHoraStr,
                    stats.get("totalClientes"),
                    stats.get("totalClientesComDebito"),
                    stats.get("totalTransacoes"),
                    stats.get("totalSaldoDevedor") instanceof BigDecimal bd ? bd.doubleValue() : 0.0,
                    nomeArquivo
            );

            helper.setText(corpoHtml, true);
            helper.addAttachment(nomeArquivo, new ByteArrayResource(jsonBytes));

            mailSender.send(message);

            this.ultimoBackupStatus = "SUCESSO";
            this.ultimoBackupMensagem = "Backup enviado com sucesso para " + destinatario + " às " + dataHoraStr;
            log.info("[Backup] {}", this.ultimoBackupMensagem);

            return Map.of(
                    "sucesso", true,
                    "mensagem", this.ultimoBackupMensagem,
                    "destinatario", destinatario,
                    "dataHora", dataHoraStr,
                    "arquivo", nomeArquivo
            );
        } catch (Exception e) {
            this.ultimoBackupStatus = "ERRO";
            this.ultimoBackupMensagem = "Erro ao enviar e-mail: " + e.getMessage();
            log.error("[Backup] Falha no disparo de e-mail: {}", e.getMessage(), e);
            return Map.of("sucesso", false, "mensagem", this.ultimoBackupMensagem);
        }
    }

    /**
     * Restauração total a partir de um arquivo JSON de backup.
     */
    @Transactional
    public Map<String, Object> restaurarBackup(InputStream jsonStream, boolean limparAntes) throws Exception {
        JsonNode root = objectMapper.readTree(jsonStream);

        if (!root.has("clientes")) {
            throw new IllegalArgumentException("O arquivo enviado não possui o formato de backup válido (campo 'clientes' ausente).");
        }

        if (limparAntes) {
            log.warn("[Backup] Limpando dados atuais antes de restaurar...");
            transacaoRepository.deleteAll();
            clienteRepository.deleteAll();
            orcamentoRepository.deleteAll();
            funcionarioRepository.deleteAll();
        }

        // Restaura configurações da loja se presentes
        if (root.has("loja") && !root.get("loja").isNull()) {
            JsonNode lojaNode = root.get("loja");
            ConfiguracaoLoja loja = configuracaoLojaRepository.findAll().stream().findFirst().orElseGet(ConfiguracaoLoja::new);
            if (lojaNode.hasNonNull("chavePix")) loja.setChavePix(lojaNode.get("chavePix").asText());
            if (lojaNode.hasNonNull("beneficiarioPix")) loja.setBeneficiarioPix(lojaNode.get("beneficiarioPix").asText());
            if (lojaNode.hasNonNull("nomeLoja")) loja.setNomeLoja(lojaNode.get("nomeLoja").asText());
            if (lojaNode.hasNonNull("emailBackup")) loja.setEmailBackup(lojaNode.get("emailBackup").asText());
            loja.setDataAtualizacao(LocalDateTime.now());
            configuracaoLojaRepository.save(loja);
        }

        int clientesRestaurados = 0;
        int transacoesRestauradas = 0;

        JsonNode clientesNode = root.get("clientes");
        if (clientesNode.isArray()) {
            for (JsonNode cNode : clientesNode) {
                Cliente cliente = new Cliente();
                cliente.setNome(cNode.hasNonNull("nome") ? cNode.get("nome").asText() : "Cliente Restaurado");
                if (cNode.hasNonNull("cpf")) cliente.setCpf(cNode.get("cpf").asText());
                if (cNode.hasNonNull("telefone")) cliente.setTelefone(cNode.get("telefone").asText());
                if (cNode.hasNonNull("email")) cliente.setEmail(cNode.get("email").asText());
                if (cNode.hasNonNull("endereco")) cliente.setEndereco(cNode.get("endereco").asText());
                if (cNode.hasNonNull("veiculo")) cliente.setVeiculo(cNode.get("veiculo").asText());
                if (cNode.hasNonNull("placa")) cliente.setPlaca(cNode.get("placa").asText());
                if (cNode.hasNonNull("cor")) cliente.setCor(cNode.get("cor").asText());
                if (cNode.hasNonNull("anoFabricacao")) cliente.setAnoFabricacao(cNode.get("anoFabricacao").asText());
                if (cNode.hasNonNull("observacoes")) cliente.setObservacoes(cNode.get("observacoes").asText());
                if (cNode.hasNonNull("limiteCredito")) cliente.setLimiteCredito(new BigDecimal(cNode.get("limiteCredito").asText()));
                if (cNode.hasNonNull("creditoDisponivel")) cliente.setCreditoDisponivel(new BigDecimal(cNode.get("creditoDisponivel").asText()));
                if (cNode.hasNonNull("ativo")) cliente.setAtivo(cNode.get("ativo").asBoolean());
                if (cNode.hasNonNull("diaVencimento")) cliente.setDiaVencimento(cNode.get("diaVencimento").asInt());

                cliente.setDataRegistro(LocalDateTime.now());
                cliente.setDataAtualizacao(LocalDateTime.now());
                cliente.setHistorico(new ArrayList<>());

                JsonNode historicoNode = cNode.get("historico");
                if (historicoNode != null && historicoNode.isArray()) {
                    for (JsonNode tNode : historicoNode) {
                        TipoTransacao tipo = TipoTransacao.valueOf(tNode.get("tipo").asText());
                        BigDecimal valor = new BigDecimal(tNode.get("valor").asText());
                        String desc = tNode.hasNonNull("descricao") ? tNode.get("descricao").asText() : "";
                        String operador = tNode.hasNonNull("operador") ? tNode.get("operador").asText() : "Backup";

                        Transacao t = new Transacao(tipo, valor, desc, cliente);
                        t.setOperador(operador);
                        if (tNode.hasNonNull("formaPagamento")) {
                            t.setFormaPagamento(tNode.get("formaPagamento").asText());
                        }
                        if (tNode.hasNonNull("dataRegistro")) {
                            try {
                                t.setDataRegistro(LocalDateTime.parse(tNode.get("dataRegistro").asText()));
                            } catch (Exception ex) {
                                t.setDataRegistro(LocalDateTime.now());
                            }
                        } else {
                            t.setDataRegistro(LocalDateTime.now());
                        }
                        cliente.getHistorico().add(t);
                        transacoesRestauradas++;
                    }
                }

                clienteRepository.save(cliente);
                clientesRestaurados++;
            }
        }

        // Restaura usuários caso estejam no arquivo
        int usuariosRestaurados = 0;
        if (root.has("usuarios") && root.get("usuarios").isArray()) {
            for (JsonNode uNode : root.get("usuarios")) {
                String username = uNode.get("usuario").asText();
                if (usuarioRepository.findByUsuario(username).isEmpty()) {
                    Usuario u = Usuario.builder()
                            .nome(uNode.get("nome").asText())
                            .usuario(username)
                            .senha(uNode.get("senha").asText())
                            .administrador(uNode.hasNonNull("administrador") && uNode.get("administrador").asBoolean())
                            .ativo(uNode.hasNonNull("ativo") ? uNode.get("ativo").asBoolean() : true)
                            .dataRegistro(LocalDateTime.now())
                            .dataAtualizacao(LocalDateTime.now())
                            .build();
                    usuarioRepository.save(u);
                    usuariosRestaurados++;
                }
            }
        }

        // Restaura funcionários caso estejam no arquivo
        int funcionariosRestaurados = 0;
        if (root.has("funcionarios") && root.get("funcionarios").isArray()) {
            for (JsonNode fNode : root.get("funcionarios")) {
                String cpfFunc = fNode.hasNonNull("cpf") ? fNode.get("cpf").asText() : null;
                if (cpfFunc != null && funcionarioRepository.findByCpf(cpfFunc).isPresent()) {
                    continue;
                }
                Funcionario func = Funcionario.builder()
                        .nome(fNode.hasNonNull("nome") ? fNode.get("nome").asText() : "Funcionário")
                        .cpf(cpfFunc)
                        .pix(fNode.hasNonNull("pix") ? fNode.get("pix").asText() : null)
                        .telefone(fNode.hasNonNull("telefone") ? fNode.get("telefone").asText() : "Não informado")
                        .endereco(fNode.hasNonNull("endereco") ? fNode.get("endereco").asText() : null)
                        .especialidade(fNode.hasNonNull("especialidade") ? fNode.get("especialidade").asText() : null)
                        .valorMaoDeObra(fNode.hasNonNull("valorMaoDeObra") ? new BigDecimal(fNode.get("valorMaoDeObra").asText()) : BigDecimal.ZERO)
                        .observacoes(fNode.hasNonNull("observacoes") ? fNode.get("observacoes").asText() : null)
                        .ativo(!fNode.hasNonNull("ativo") || fNode.get("ativo").asBoolean())
                        .build();
                funcionarioRepository.save(func);
                funcionariosRestaurados++;
            }
        }

        // Restaura orçamentos caso estejam no arquivo
        int orcamentosRestaurados = 0;
        if (root.has("orcamentos") && root.get("orcamentos").isArray()) {
            for (JsonNode oNode : root.get("orcamentos")) {
                Integer numero = oNode.hasNonNull("numero") ? oNode.get("numero").asInt() : null;
                if (numero == null || orcamentoRepository.existsByNumero(numero)) {
                    numero = (orcamentoRepository.findMaxNumero() != null ? orcamentoRepository.findMaxNumero() : 0) + 1;
                }
                Orcamento orc = new Orcamento();
                orc.setNumero(numero);
                if (oNode.hasNonNull("clienteId")) orc.setClienteId(oNode.get("clienteId").asLong());
                orc.setClienteNome(oNode.hasNonNull("clienteNome") ? oNode.get("clienteNome").asText() : "Cliente");
                if (oNode.hasNonNull("clienteTelefone")) orc.setClienteTelefone(oNode.get("clienteTelefone").asText());
                if (oNode.hasNonNull("clienteEndereco")) orc.setClienteEndereco(oNode.get("clienteEndereco").asText());
                if (oNode.hasNonNull("veiculo")) orc.setVeiculo(oNode.get("veiculo").asText());
                if (oNode.hasNonNull("placa")) orc.setPlaca(oNode.get("placa").asText());
                if (oNode.hasNonNull("cor")) orc.setCor(oNode.get("cor").asText());
                if (oNode.hasNonNull("anoFabricacao")) orc.setAnoFabricacao(oNode.get("anoFabricacao").asText());
                if (oNode.hasNonNull("quilometragem")) orc.setQuilometragem(oNode.get("quilometragem").asText());
                if (oNode.hasNonNull("funcionarioId")) orc.setFuncionarioId(oNode.get("funcionarioId").asLong());
                if (oNode.hasNonNull("responsavel")) orc.setResponsavel(oNode.get("responsavel").asText());
                if (oNode.hasNonNull("valorMaoDeObraFuncionario")) orc.setValorMaoDeObraFuncionario(new BigDecimal(oNode.get("valorMaoDeObraFuncionario").asText()));
                if (oNode.hasNonNull("maoDeObraFuncionarioPaga")) orc.setMaoDeObraFuncionarioPaga(oNode.get("maoDeObraFuncionarioPaga").asBoolean());
                if (oNode.hasNonNull("dataPagamentoFuncionario")) {
                    try { orc.setDataPagamentoFuncionario(LocalDateTime.parse(oNode.get("dataPagamentoFuncionario").asText())); } catch (Exception ignored) {}
                }
                if (oNode.hasNonNull("lancadoFinanceiro")) orc.setLancadoFinanceiro(oNode.get("lancadoFinanceiro").asBoolean());
                if (oNode.hasNonNull("pago")) orc.setPago(oNode.get("pago").asBoolean());
                if (oNode.hasNonNull("formaPagamentoRecebida")) orc.setFormaPagamentoRecebida(oNode.get("formaPagamentoRecebida").asText());
                if (oNode.hasNonNull("dataPagamento")) {
                    try { orc.setDataPagamento(LocalDateTime.parse(oNode.get("dataPagamento").asText())); } catch (Exception ignored) {}
                }
                if (oNode.hasNonNull("dataEntrada")) {
                    try { orc.setDataEntrada(LocalDate.parse(oNode.get("dataEntrada").asText())); } catch (Exception ignored) {}
                }
                if (oNode.hasNonNull("dataRetirada")) {
                    try { orc.setDataRetirada(LocalDate.parse(oNode.get("dataRetirada").asText())); } catch (Exception ignored) {}
                }
                if (oNode.hasNonNull("servicosTerceiros")) orc.setServicosTerceiros(new BigDecimal(oNode.get("servicosTerceiros").asText()));
                if (oNode.hasNonNull("materialUsado")) orc.setMaterialUsado(new BigDecimal(oNode.get("materialUsado").asText()));
                if (oNode.hasNonNull("maoDeObra")) orc.setMaoDeObra(new BigDecimal(oNode.get("maoDeObra").asText()));
                if (oNode.hasNonNull("formaPagamento")) orc.setFormaPagamento(oNode.get("formaPagamento").asText());
                if (oNode.hasNonNull("validadeDias")) orc.setValidadeDias(oNode.get("validadeDias").asInt());
                if (oNode.hasNonNull("status")) orc.setStatus(oNode.get("status").asText());
                if (oNode.hasNonNull("observacoes")) orc.setObservacoes(oNode.get("observacoes").asText());
                if (oNode.hasNonNull("operador")) orc.setOperador(oNode.get("operador").asText());

                List<OrcamentoItem> itens = new ArrayList<>();
                if (oNode.has("itens") && oNode.get("itens").isArray()) {
                    int ordem = 0;
                    for (JsonNode iNode : oNode.get("itens")) {
                        OrcamentoItem item = OrcamentoItem.builder()
                                .descricao(iNode.hasNonNull("descricao") ? iNode.get("descricao").asText() : "Serviço")
                                .valor(iNode.hasNonNull("valor") ? new BigDecimal(iNode.get("valor").asText()) : BigDecimal.ZERO)
                                .ordem(iNode.hasNonNull("ordem") ? iNode.get("ordem").asInt() : ordem)
                                .orcamento(orc)
                                .build();
                        itens.add(item);
                        ordem++;
                    }
                }
                orc.setItens(itens);
                orc.recalcularTotalGeral();
                orcamentoRepository.save(orc);
                orcamentosRestaurados++;
            }
        }

        Map<String, Object> resp = new HashMap<>();
        resp.put("sucesso", true);
        resp.put("clientesRestaurados", clientesRestaurados);
        resp.put("transacoesRestauradas", transacoesRestauradas);
        resp.put("usuariosRestaurados", usuariosRestaurados);
        resp.put("orcamentosRestaurados", orcamentosRestaurados);
        resp.put("mensagem", String.format("Restauração concluída! %d clientes, %d transações e %d orçamentos recuperados com sucesso.",
                clientesRestaurados, transacoesRestauradas, orcamentosRestaurados));

        return resp;
    }

    /**
     * Retorna o status geral do serviço de backup.
     */
    public Map<String, Object> obterStatusBackup() {
        ConfiguracaoLoja loja = configuracaoLojaRepository.findAll().stream().findFirst().orElse(null);
        String emailCadastrado = (loja != null && loja.getEmailBackup() != null) ? loja.getEmailBackup() : defaultEmailTo;

        Map<String, Object> status = new HashMap<>();
        status.put("ativo", backupEnabled);
        status.put("frequencia", "Diariamente às 02:00 da manhã");
        status.put("fusoHorario", "America/Sao_Paulo (Horário de Brasília)");
        status.put("emailDestino", emailCadastrado != null ? emailCadastrado : "");
        status.put("smtpAutenticado", mailSenderUsername != null && !mailSenderUsername.isBlank());
        status.put("ultimaExecucaoData", ultimoBackupData != null ? ultimoBackupData.format(FORMATO_DATA_HORA) : null);
        status.put("ultimoStatus", ultimoBackupStatus);
        status.put("ultimaMensagem", ultimoBackupMensagem);

        return status;
    }
}
