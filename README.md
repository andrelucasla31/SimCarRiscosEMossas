# 🚗 SIM CAR RISCOS E MOSSAS - Sistema de Caderneta Digital & Fiado

Sistema completo de controle financeiro, gestão de clientes, serviços a prazo, pagamentos e cobranças automatizadas para a **SIM CAR RISCOS E MOSSAS**.

[![Status](https://img.shields.io/badge/Status-Produção%20Online-success?style=for-the-badge&logo=render)](https://simcarriscosemossas.onrender.com)
[![Java](https://img.shields.io/badge/Java-17-orange?style=for-the-badge&logo=openjdk)](https://www.oracle.com/java/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.x-brightgreen?style=for-the-badge&logo=springboot)](https://spring.io/projects/spring-boot)
[![Database](https://img.shields.io/badge/Database-PostgreSQL%20(Supabase)-blue?style=for-the-badge&logo=postgresql)](https://supabase.com/)

---

## 🌐 Acesso em Produção

* **URL do Sistema:** [https://simcarriscosemossas.onrender.com](https://simcarriscosemossas.onrender.com)
* **Hospedagem:** Render Cloud Platform
* **Banco de Dados em Nuvem:** PostgreSQL (Supabase)
* **Disponibilidade:** 24/7 ativo com serviço de *Keep-Alive* contínuo.

---

## ✨ Principais Funcionalidades

### 1. 👥 Gestão de Clientes & Limite de Crédito
* Cadastro ágil com **Nome**, **WhatsApp com DDD**, **Limite de Crédito** e **Dia Fixo de Vencimento**.
* Alerta visual e bloqueio caso o cliente atinja o limite máximo estipulado.
* Pesquisa rápida em tempo real por nome ou telefone.

### 2. 📅 Ciclo Inteligente de Vencimento
* Escolha explícita no cadastro entre **Neste Mês** ou **Próximo Mês** para o primeiro vencimento.
* Evita marcações incorretas de "Vencido" quando o cliente é cadastrado após o dia fixo de acerto.
* Atalhos rápidos na ficha do cliente para reagendar o vencimento com um clique.

### 3. 📖 Migração do Caderninho Físico (Lançamentos Antigos)
* Opção integrada no cadastro de clientes para importar serviços e dívidas acumuladas do caderno tradicional de papel.
* Seletor de datas retroativas para registrar lançamentos passados com a data real original.
* Campo de "Nova Compra Fiada" com atalhos de data (*Hoje*, *Ontem*, *Mês Passado*) para lançamentos históricos avulsos.

### 4. 💵 Formas de Pagamento & Baixa Rápida
* Registro de pagamentos via **Dinheiro**, **Pix** e **Ticket**.
* Botões rápidos de quitação parcial: **R$ 10**, **R$ 20**, **R$ 50**, **Quitar Total** ou **Valor Personalizado**.
* Configuração da chave Pix e do nome do favorecido da **SIM CAR RISCOS E MOSSAS** diretamente no sistema.

### 5. 📊 Extrato Mensal & Saldos Pendentes
* Acompanhamento mês a mês com total lançado, total abatido e saldo remanescente em aberto.
* Histórico cronológico completo de lançamentos e pagamentos com identificação do operador.

### 6. 📲 Cobrança via WhatsApp
* Geração com 1 clique de mensagem de cobrança amigável e detalhada.
* Envio direto para o WhatsApp do cliente com o resumo da dívida, data de vencimento e chave Pix para pagamento imediato.

### 7. 🔐 Autenticação, Usuários & Auditoria
* Controle de acesso por login e senha criptografados (BCrypt).
* Perfis hierárquicos:
  * **Administrador:** Acesso total, exclusão de clientes e transações, gestão de operadores e configurações de backup.
  * **Operador:** Lançamento de vendas/serviços a prazo e recebimento de pagamentos do caixa.
* Registro automático do operador em cada transação financeira para auditoria.

### 8. 🛡️ Segurança & Backup Automático
* Rotina automática diária com disparo do banco de dados em arquivo `.json` diretamente para o e-mail da administração.
* Opção de download manual e restauração instantânea do banco.

---

## 🏗️ Arquitetura do Projeto

```
SimCarRiscosEMossas/
├── src/main/java/com/simcarriscosemossas/
│   ├── SimCarRiscosEMossasApplication.java   # Inicialização da aplicação Spring Boot
│   ├── config/                                # Configurações de segurança, CORS e sessões
│   ├── controller/
│   │   ├── ClienteController.java             # APIs de clientes e transações financeiras
│   │   ├── UsuarioController.java             # APIs de autenticação e gestão de usuários
│   │   ├── ConfiguracaoController.java        # Configurações gerais (Pix, Loja)
│   │   ├── PingController.java                # Health check para keep-alive
│   │   └── BackupController.java              # Gestão e disparo manual de backups
│   ├── entity/                                # Entidades JPA (Cliente, Transacao, Usuario, etc.)
│   ├── repository/                            # Interfaces Spring Data JPA
│   └── service/
│       ├── ClienteService.java                # Regras de negócio de fiado
│       ├── BackupService.java                 # Rotina diária de backup e envio por e-mail
│       └── KeepAliveService.java              # Serviço de monitoramento anti-hibernação
└── src/main/resources/
    ├── application.properties                 # Configurações do ambiente
    └── static/
        ├── index.html                         # Interface principal (Dashboard e Caderneta)
        ├── app.js                             # Lógica de interface e chamadas assíncronas
        ├── login.html                         # Tela de autenticação dos operadores
        ├── login.js                           # Controle de sessão e login
        └── style.css                          # Ajustes estéticos e responsividade
```

---

## 🛠️ Tecnologias Utilizadas

* **Linguagem:** Java 17 (LTS)
* **Framework:** Spring Boot 4.x (Spring Web, Spring Data JPA, Spring Mail)
* **Banco de Dados:** PostgreSQL (Produção / Supabase) / H2 (Testes locais)
* **Frontend:** HTML5, JavaScript Moderno (ES6+), Tailwind CSS, FontAwesome 6
* **Deploy & Nuvem:** Render Cloud + Supabase PostgreSQL
* **CI/CD & Keep-Alive:** GitHub Actions Workflow

---

## 🚀 Como Executar Localmente

### Pré-requisitos
* Java JDK 17 instalado
* Maven 3.8+ (ou o wrapper `./mvnw` incluído no projeto)

### 1. Clonar o repositório
```bash
git clone https://github.com/AldairAraujo95/SimCarRiscosEMossas.git
cd SimCarRiscosEMossas
```

### 2. Configurar variáveis de ambiente (Opcional para H2 local)
Para rodar conectado ao banco local H2 padrão de desenvolvimento, basta executar:

```bash
./mvnw clean spring-boot:run
```

Para rodar apontando para o banco PostgreSQL de produção:
```bash
export SPRING_DATASOURCE_URL="jdbc:postgresql://<HOST>:5432/postgres?sslmode=require"
export SPRING_DATASOURCE_USERNAME="postgres.<PROJECT_REF>"
export SPRING_DATASOURCE_PASSWORD="<SENHA>"
./mvnw clean spring-boot:run
```

### 3. Acessar localmente
* **Painel SIM CAR RISCOS E MOSSAS:** [http://localhost:8080](http://localhost:8080)
* **API REST:** [http://localhost:8080/api/clientes](http://localhost:8080/api/clientes)

---

## 📡 Principais Endpoints da API

| Método | Endpoint | Perfil | Descrição |
|---|---|---|---|
| `POST` | `/api/usuarios/login` | Público | Autentica operador ou admin no sistema |
| `GET` | `/api/usuarios/me` | Usuário | Retorna os dados do usuário conectado |
| `GET` | `/api/clientes` | Usuário | Lista todos os clientes e seus saldos |
| `POST` | `/api/clientes` | Usuário | Cadastra um novo cliente |
| `PUT` | `/api/clientes/{id}` | Usuário | Atualiza dados cadastrais |
| `PUT` | `/api/clientes/{id}/vencimento` | Usuário | Atualiza a data combinada de vencimento |
| `POST` | `/api/clientes/{id}/transacoes` | Usuário | Lança uma compra fiada ou abatimento/pagamento |
| `DELETE` | `/api/clientes/transacoes/{id}` | Admin | Remove uma transação (auditoria) |
| `DELETE` | `/api/clientes/{id}` | Admin | Exclui permanentemente um cliente e seu histórico |
| `POST` | `/api/backup/email` | Admin | Dispara o backup manual por e-mail |

---

## 🚗 Identidade & Customizações

O sistema foi customizado para atender às rotinas da **SIM CAR RISCOS E MOSSAS**:
* Identidade visual moderna em tons escuros e esmeralda.
* Lançamentos flexíveis para serviços de funilaria, pintura, riscos e mossas.
* Suporte total a smartphones e tablets diretamente no atendimento.

---

**Desenvolvido para SIM CAR RISCOS E MOSSAS.**  
*Todos os direitos reservados.*
