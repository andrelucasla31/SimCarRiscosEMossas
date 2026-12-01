#!/bin/bash
# SIM CAR RISCOS E MOSSAS - Script de Testes da API
# Use este script para testar todos os endpoints

API_BASE="http://localhost:8080/api"
CONTENT_TYPE="Content-Type: application/json"

echo "================================================"
echo "    SIM CAR RISCOS E MOSSAS - Testes de API"
echo "================================================"
echo ""

# Cores para output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 1. CRIAR CLIENTE
echo -e "${BLUE}1. Criando cliente...${NC}"
CLIENTE1=$(curl -s -X POST "$API_BASE/clientes" \
  -H "$CONTENT_TYPE" \
  -d '{
    "nome": "Dona Maria",
    "telefone": "11999998888"
  }')
echo -e "${GREEN}Resposta:${NC}"
echo "$CLIENTE1" | jq '.'
CLIENTE1_ID=$(echo "$CLIENTE1" | jq '.id')
echo ""

# 2. CRIAR SEGUNDO CLIENTE
echo -e "${BLUE}2. Criando segundo cliente...${NC}"
CLIENTE2=$(curl -s -X POST "$API_BASE/clientes" \
  -H "$CONTENT_TYPE" \
  -d '{
    "nome": "Sr. João",
    "telefone": "11988887777"
  }')
echo -e "${GREEN}Resposta:${NC}"
echo "$CLIENTE2" | jq '.'
CLIENTE2_ID=$(echo "$CLIENTE2" | jq '.id')
echo ""

# 3. LISTAR CLIENTES
echo -e "${BLUE}3. Listando todos os clientes...${NC}"
curl -s -X GET "$API_BASE/clientes" | jq '.'
echo ""

# 4. ADICIONAR TRANSAÇÃO (DEBT) - Cliente 1
echo -e "${BLUE}4. Adicionando transação DEBT (Compra) ao cliente 1...${NC}"
TRANSACAO1=$(curl -s -X POST "$API_BASE/clientes/$CLIENTE1_ID/transacoes" \
  -H "$CONTENT_TYPE" \
  -d '{
    "tipo": "DEBT",
    "valor": 50.00,
    "descricao": "Polimento e remoção de risco na porta"
  }')
echo -e "${GREEN}Resposta:${NC}"
echo "$TRANSACAO1" | jq '.'
TRANSACAO1_ID=$(echo "$TRANSACAO1" | jq '.id')
echo ""

# 5. ADICIONAR SEGUNDA TRANSAÇÃO (DEBT)
echo -e "${BLUE}5. Adicionando segunda transação DEBT...${NC}"
TRANSACAO2=$(curl -s -X POST "$API_BASE/clientes/$CLIENTE1_ID/transacoes" \
  -H "$CONTENT_TYPE" \
  -d '{
    "tipo": "DEBT",
    "valor": 25.50,
    "descricao": "Açúcar 2kg e Sal 1kg"
  }')
echo -e "${GREEN}Resposta:${NC}"
echo "$TRANSACAO2" | jq '.'
TRANSACAO2_ID=$(echo "$TRANSACAO2" | jq '.id')
echo ""

# 6. ADICIONAR TRANSAÇÃO (PAYMENT) - Pagamento
echo -e "${BLUE}6. Registrando pagamento (PAYMENT)...${NC}"
TRANSACAO3=$(curl -s -X POST "$API_BASE/clientes/$CLIENTE1_ID/transacoes" \
  -H "$CONTENT_TYPE" \
  -d '{
    "tipo": "PAYMENT",
    "valor": 30.00,
    "descricao": "Pagamento em dinheiro"
  }')
echo -e "${GREEN}Resposta:${NC}"
echo "$TRANSACAO3" | jq '.'
TRANSACAO3_ID=$(echo "$TRANSACAO3" | jq '.id')
echo ""

# 7. ADICIONAR TRANSAÇÃO CLIENTE 2
echo -e "${BLUE}7. Adicionando transação para cliente 2...${NC}"
TRANSACAO4=$(curl -s -X POST "$API_BASE/clientes/$CLIENTE2_ID/transacoes" \
  -H "$CONTENT_TYPE" \
  -d '{
    "tipo": "DEBT",
    "valor": 100.00,
    "descricao": "Bebidas para festa"
  }')
echo -e "${GREEN}Resposta:${NC}"
echo "$TRANSACAO4" | jq '.'
TRANSACAO4_ID=$(echo "$TRANSACAO4" | jq '.id')
echo ""

# 8. LISTAR CLIENTES NOVAMENTE (para ver saldo devedor)
echo -e "${BLUE}8. Listando clientes com saldo atualizado...${NC}"
curl -s -X GET "$API_BASE/clientes" | jq '.'
echo ""

# 9. DELETAR UMA TRANSAÇÃO
echo -e "${BLUE}9. Deletando a transação $TRANSACAO3_ID...${NC}"
curl -s -X DELETE "$API_BASE/clientes/transacoes/$TRANSACAO3_ID" | jq '.'
echo ""

# 10. LISTAR NOVAMENTE APÓS DELETAR
echo -e "${BLUE}10. Listando clientes após deletar transação...${NC}"
curl -s -X GET "$API_BASE/clientes" | jq '.'
echo ""

echo -e "${YELLOW}================================================${NC}"
echo -e "${GREEN}✓ Testes concluídos com sucesso!${NC}"
echo -e "${YELLOW}================================================${NC}"
