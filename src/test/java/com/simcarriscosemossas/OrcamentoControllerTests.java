package com.simcarriscosemossas;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrcamentoControllerTests {

    @Autowired
    private MockMvc mockMvc;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void deveCriarAtualizarListarEExcluirOrcamentoComCalculoDeTotal() throws Exception {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("usuario-autenticado", 1L);
        session.setAttribute("usuario-admin", true);

        mockMvc.perform(get("/api/orcamentos/proximo-numero").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.proximoNumero").value(1))
                .andExpect(jsonPath("$.formatado").value("0001"));

        String payloadCriacao = """
                {
                  "clienteNome": "Lucas Oliveira",
                  "clienteTelefone": "71987068152",
                  "clienteEndereco": "Rua das Flores, 100",
                  "veiculo": "Honda Civic",
                  "placa": "abc1d23",
                  "cor": "Prata",
                  "anoFabricacao": "2022",
                  "dataEntrada": "2026-12-01",
                  "dataRetirada": "2026-12-03",
                  "servicosTerceiros": 50.00,
                  "materialUsado": 100.00,
                  "maoDeObra": 150.00,
                  "formaPagamento": "PIX, DINHEIRO",
                  "validadeDias": 30,
                  "itens": [
                    { "descricao": "Polimento geral", "valor": 200.00, "ordem": 0 },
                    { "descricao": "Remoção de mossa porta", "valor": 120.00, "ordem": 1 }
                  ]
                }
                """;

        MvcResult createResult = mockMvc.perform(post("/api/orcamentos")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payloadCriacao))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.numero").value(1))
                .andExpect(jsonPath("$.placa").value("ABC1D23"))
                .andExpect(jsonPath("$.totalGeral").value(620.00))
                .andExpect(jsonPath("$.itens.length()").value(2))
                .andReturn();

        JsonNode createdJson = objectMapper.readTree(createResult.getResponse().getContentAsString());
        long id = createdJson.get("id").asLong();

        mockMvc.perform(get("/api/orcamentos").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id))
                .andExpect(jsonPath("$[0].clienteNome").value("Lucas Oliveira"));

        String payloadAtualizacao = """
                {
                  "clienteNome": "Lucas Oliveira",
                  "clienteTelefone": "71987068152",
                  "veiculo": "Honda Civic",
                  "placa": "ABC1D23",
                  "servicosTerceiros": 0.00,
                  "materialUsado": 50.00,
                  "maoDeObra": 100.00,
                  "status": "APROVADO",
                  "itens": [
                    { "descricao": "Polimento geral", "valor": 250.00, "ordem": 0 }
                  ]
                }
                """;

        mockMvc.perform(put("/api/orcamentos/" + id)
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payloadAtualizacao))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APROVADO"))
                .andExpect(jsonPath("$.totalGeral").value(400.00))
                .andExpect(jsonPath("$.itens.length()").value(1));

        mockMvc.perform(delete("/api/orcamentos/" + id).session(session))
                .andExpect(status().isNoContent());
    }

    @Test
    void deveCadastrarClienteComVeiculoLancarOrcamentoNoFinanceiroERegistrarPagamentoCartao() throws Exception {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("usuario-autenticado", 1L);
        session.setAttribute("usuario-admin", true);

        String clientePayload = """
                {
                  "nome": "Mariana Costa",
                  "telefone": "71999887766",
                  "cpf": "12345678901",
                  "email": "mariana@exemplo.com",
                  "endereco": "Av. Paralela, 500",
                  "veiculo": "Hyundai HB20",
                  "placa": "qwe4r56",
                  "cor": "Branco",
                  "anoFabricacao": "2023",
                  "observacoes": "Risco na porta direita"
                }
                """;

        MvcResult clienteResult = mockMvc.perform(post("/api/clientes")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(clientePayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.veiculo").value("Hyundai HB20"))
                .andExpect(jsonPath("$.placa").value("QWE4R56"))
                .andReturn();

        long clienteId = objectMapper.readTree(clienteResult.getResponse().getContentAsString()).get("id").asLong();

        String orcPayload = String.format("""
                {
                  "clienteId": %d,
                  "clienteNome": "Mariana Costa",
                  "clienteTelefone": "71999887766",
                  "veiculo": "Hyundai HB20",
                  "placa": "QWE4R56",
                  "quilometragem": "32000",
                  "responsavel": "Marcos",
                  "maoDeObra": 350.00,
                  "itens": [
                    { "descricao": "Reparo de risco porta direita", "valor": 150.00, "ordem": 0 }
                  ]
                }
                """, clienteId);

        MvcResult orcResult = mockMvc.perform(post("/api/orcamentos")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orcPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.quilometragem").value("32000"))
                .andExpect(jsonPath("$.responsavel").value("Marcos"))
                .andExpect(jsonPath("$.totalGeral").value(500.00))
                .andReturn();

        long orcId = objectMapper.readTree(orcResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/orcamentos/" + orcId + "/lancar-financeiro").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orcamento.lancadoFinanceiro").value(true))
                .andExpect(jsonPath("$.orcamento.status").value("APROVADO"))
                .andExpect(jsonPath("$.transacao.valor").value(500.00));

        // Segundo lançamento no financeiro deve ser bloqueado para evitar duplicidade
        mockMvc.perform(post("/api/orcamentos/" + orcId + "/lancar-financeiro").session(session))
                .andExpect(status().isBadRequest());

        // Registrar pagamento via Cartão de Crédito
        String pagamentoPayload = """
                {
                  "tipo": "PAYMENT",
                  "valor": 500.00,
                  "descricao": "Pagamento O.S. no cartão",
                  "formaPagamento": "CREDITO"
                }
                """;

        mockMvc.perform(post("/api/clientes/" + clienteId + "/transacoes")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(pagamentoPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.formaPagamento").value("CREDITO"));

        mockMvc.perform(delete("/api/orcamentos/" + orcId).session(session))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/clientes/" + clienteId).session(session))
                .andExpect(status().isNoContent());
    }

    @Test
    void deveCadastrarFuncionarioPrestadorEVincularNaOrdemDeServico() throws Exception {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("usuario-autenticado", 1L);
        session.setAttribute("usuario-admin", true);

        String funcPayload = """
                {
                  "nome": "João Ferreira",
                  "cpf": "111.222.333-44",
                  "pix": "joao.pix@email.com",
                  "telefone": "71988887777",
                  "endereco": "Rua da Oficina, 45 - Centro",
                  "especialidade": "Funilaria e Pintura",
                  "valorMaoDeObra": 180.00,
                  "ativo": true
                }
                """;

        MvcResult funcResult = mockMvc.perform(post("/api/funcionarios")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(funcPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nome").value("João Ferreira"))
                .andExpect(jsonPath("$.cpf").value("111.222.333-44"))
                .andExpect(jsonPath("$.pix").value("joao.pix@email.com"))
                .andExpect(jsonPath("$.telefone").value("71988887777"))
                .andExpect(jsonPath("$.endereco").value("Rua da Oficina, 45 - Centro"))
                .andExpect(jsonPath("$.valorMaoDeObra").value(180.00))
                .andReturn();

        long funcId = objectMapper.readTree(funcResult.getResponse().getContentAsString()).get("id").asLong();

        String orcPayload = String.format("""
                {
                  "clienteNome": "Pedro Alves",
                  "clienteTelefone": "71999112233",
                  "veiculo": "Fiat Argo",
                  "placa": "JKL9M10",
                  "funcionarioId": %d,
                  "maoDeObra": 280.00
                }
                """, funcId);

        MvcResult orcResult = mockMvc.perform(post("/api/orcamentos")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(orcPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.funcionarioId").value(funcId))
                .andExpect(jsonPath("$.responsavel").value("João Ferreira"))
                .andReturn();

        long orcId = objectMapper.readTree(orcResult.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(delete("/api/funcionarios/" + funcId).session(session))
                .andExpect(status().isNoContent());

        // O.S. preserva o nome do responsável mesmo após exclusão do cadastro do funcionário
        mockMvc.perform(get("/api/orcamentos/" + orcId).session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.responsavel").value("João Ferreira"));

        mockMvc.perform(delete("/api/orcamentos/" + orcId).session(session))
                .andExpect(status().isNoContent());
    }

    @Test
    void deveLancarNoFinanceiroAoAprovarEMarcarPagamentoDaOs() throws Exception {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("usuario-autenticado", 1L);
        session.setAttribute("usuario-admin", true);

        String funcPayload = """
                {
                  "nome": "Carlos Polidor",
                  "cpf": "222.333.444-55",
                  "pix": "carlos@pix.com",
                  "telefone": "71977776666",
                  "endereco": "Rua B, 10",
                  "valorMaoDeObra": 120.00,
                  "ativo": true
                }
                """;
        MvcResult funcResult = mockMvc.perform(post("/api/funcionarios")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(funcPayload))
                .andExpect(status().isCreated())
                .andReturn();
        long funcId = objectMapper.readTree(funcResult.getResponse().getContentAsString()).get("id").asLong();

        // Criar O.S. já APROVADA e com colaborador vinculado -> deve preencher mão de obra do colaborador e lançar automaticamente no financeiro
        String osAprovadaPayload = String.format("""
                {
                  "clienteNome": "Fernanda Lima",
                  "clienteTelefone": "71988881111",
                  "veiculo": "VW Polo",
                  "placa": "POL1O22",
                  "status": "APROVADO",
                  "funcionarioId": %d,
                  "itens": [
                    { "descricao": "Polimento e cristalização", "valor": 350.00, "ordem": 0 }
                  ]
                }
                """, funcId);

        MvcResult osResult = mockMvc.perform(post("/api/orcamentos")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(osAprovadaPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("APROVADO"))
                .andExpect(jsonPath("$.lancadoFinanceiro").value(true))
                .andExpect(jsonPath("$.pago").value(false))
                .andExpect(jsonPath("$.valorMaoDeObraFuncionario").value(120.00))
                .andReturn();

        JsonNode osJson = objectMapper.readTree(osResult.getResponse().getContentAsString());
        long osId = osJson.get("id").asLong();
        long clienteAutoId = osJson.get("clienteId").asLong();

        // Concluir O.S. ainda sem pagamento -> permanece pago=false
        mockMvc.perform(put("/api/orcamentos/" + osId + "/status")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"CONCLUIDO\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONCLUIDO"))
                .andExpect(jsonPath("$.pago").value(false));

        // Registrar pagamento da O.S. via PIX -> marca pago=true e abate saldo no financeiro do cliente
        mockMvc.perform(post("/api/orcamentos/" + osId + "/registrar-pagamento")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"formaPagamento\": \"PIX\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orcamento.pago").value(true))
                .andExpect(jsonPath("$.orcamento.formaPagamentoRecebida").value("PIX"))
                .andExpect(jsonPath("$.pagamentoRegistrado").value(true));

        // Verificar que o saldo devedor do cliente foi zerado
        mockMvc.perform(get("/api/clientes").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + clienteAutoId + ")].saldoDevedor").value(0.0));

        mockMvc.perform(delete("/api/orcamentos/" + osId).session(session))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/funcionarios/" + funcId).session(session))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/clientes/" + clienteAutoId).session(session))
                .andExpect(status().isNoContent());
    }

    @Test
    void deveControlarRepasseDeMaoDeObraParaColaborador() throws Exception {
        MockHttpSession session = new MockHttpSession();
        session.setAttribute("usuario-autenticado", 1L);
        session.setAttribute("usuario-admin", true);

        String funcPayload = """
                {
                  "nome": "Rafael Pintura",
                  "cpf": "333.444.555-66",
                  "pix": "rafael@pix.com",
                  "telefone": "71966665555",
                  "endereco": "Av. Oficina, 99",
                  "valorMaoDeObra": 200.00,
                  "ativo": true
                }
                """;
        MvcResult funcResult = mockMvc.perform(post("/api/funcionarios")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(funcPayload))
                .andExpect(status().isCreated())
                .andReturn();
        long funcId = objectMapper.readTree(funcResult.getResponse().getContentAsString()).get("id").asLong();

        // 1) O.S. PENDENTE não permite pagar mão de obra ainda
        String osPendentePayload = String.format("""
                {
                  "clienteNome": "Lucas Oliveira",
                  "clienteTelefone": "71955554444",
                  "veiculo": "Chevrolet Onix",
                  "placa": "ONX1A23",
                  "status": "PENDENTE",
                  "funcionarioId": %d,
                  "itens": [
                    { "descricao": "Pintura para-choque", "valor": 450.00, "ordem": 0 }
                  ]
                }
                """, funcId);
        MvcResult os1Res = mockMvc.perform(post("/api/orcamentos")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(osPendentePayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.maoDeObraFuncionarioPaga").value(false))
                .andReturn();
        long os1Id = objectMapper.readTree(os1Res.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/orcamentos/" + os1Id + "/pagar-funcionario").session(session))
                .andExpect(status().isBadRequest());

        // Aprovar O.S. 1 e pagar individualmente ao colaborador
        mockMvc.perform(put("/api/orcamentos/" + os1Id + "/status")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"APROVADO\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/orcamentos/" + os1Id + "/pagar-funcionario").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maoDeObraFuncionarioPaga").value(true));

        // Segundo pagamento na mesma O.S. deve ser rejeitado
        mockMvc.perform(post("/api/orcamentos/" + os1Id + "/pagar-funcionario").session(session))
                .andExpect(status().isBadRequest());

        // 2) Criar segunda O.S. APROVADA para quitar pendentes em lote pelo endpoint do funcionário
        String osAprovadaPayload = String.format("""
                {
                  "clienteNome": "Bruna Santos",
                  "clienteTelefone": "71944443333",
                  "veiculo": "Renault Kwid",
                  "placa": "KWD2B34",
                  "status": "APROVADO",
                  "funcionarioId": %d,
                  "valorMaoDeObraFuncionario": 150.00,
                  "itens": [
                    { "descricao": "Reparo lateral", "valor": 380.00, "ordem": 0 }
                  ]
                }
                """, funcId);
        MvcResult os2Res = mockMvc.perform(post("/api/orcamentos")
                        .session(session)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(osAprovadaPayload))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode os2Json = objectMapper.readTree(os2Res.getResponse().getContentAsString());
        long os2Id = os2Json.get("id").asLong();
        long cli2Id = os2Json.get("clienteId").asLong();

        mockMvc.perform(post("/api/funcionarios/" + funcId + "/pagar-pendentes").session(session))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.quantidadePaga").value(1))
                .andExpect(jsonPath("$.totalPago").value(150.00));

        // Limpeza
        Long cli1Id = objectMapper.readTree(
                mockMvc.perform(get("/api/orcamentos/" + os1Id).session(session))
                        .andReturn().getResponse().getContentAsString())
                .path("clienteId").asLong(0);

        mockMvc.perform(delete("/api/orcamentos/" + os1Id).session(session)).andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/orcamentos/" + os2Id).session(session)).andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/funcionarios/" + funcId).session(session)).andExpect(status().isNoContent());
        if (cli1Id > 0) {
            mockMvc.perform(delete("/api/clientes/" + cli1Id).session(session)).andExpect(status().isNoContent());
        }
        if (cli2Id > 0) {
            mockMvc.perform(delete("/api/clientes/" + cli2Id).session(session)).andExpect(status().isNoContent());
        }
    }
}
