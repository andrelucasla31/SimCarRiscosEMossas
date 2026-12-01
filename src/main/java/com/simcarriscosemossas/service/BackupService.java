package com.simcarriscosemossas.service;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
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
import com.simcarriscosemossas.entity.Transacao;
import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.entity.enums.TipoTransacao;
import com.simcarriscosemossas.repository.ClienteRepository;
import com.simcarriscosemossas.repository.ConfiguracaoLojaRepository;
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

        Map<String, Object> resp = new HashMap<>();
        resp.put("sucesso", true);
        resp.put("clientesRestaurados", clientesRestaurados);
        resp.put("transacoesRestauradas", transacoesRestauradas);
        resp.put("usuariosRestaurados", usuariosRestaurados);
        resp.put("mensagem", String.format("Restauração concluída! %d clientes e %d transações recuperados com sucesso.",
                clientesRestaurados, transacoesRestauradas));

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
