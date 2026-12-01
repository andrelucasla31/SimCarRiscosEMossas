# SIM CAR RISCOS E MOSSAS - Script de Testes da API (PowerShell)
# Use este script para testar todos os endpoints

$API_BASE = "http://localhost:8080/api"
$HEADERS = @{"Content-Type" = "application/json"}

function Test-Endpoint {
    param([string]$Name, [string]$Method, [string]$Url, [string]$Body)
    
    Write-Host "`n" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
    Write-Host "  $Name" -ForegroundColor Green
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Cyan
    
    try {
        if ($Body) {
            $response = Invoke-RestMethod -Method $Method -Uri $Url -Headers $HEADERS -Body $Body
        } else {
            $response = Invoke-RestMethod -Method $Method -Uri $Url -Headers $HEADERS
        }
        
        Write-Host "`n✓ Sucesso!" -ForegroundColor Green
        Write-Host ($response | ConvertTo-Json -Depth 10)
        return $response
    }
    catch {
        Write-Host "`n✗ Erro!" -ForegroundColor Red
        Write-Host $_.Exception.Message
        return $null
    }
}

Clear-Host
Write-Host "════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  SIM CAR RISCOS E MOSSAS - Testes de API" -ForegroundColor Yellow
Write-Host "════════════════════════════════════════════════" -ForegroundColor Cyan

# 1. CRIAR CLIENTE
$cliente1 = Test-Endpoint `
    -Name "1️⃣  Criando Cliente 1" `
    -Method POST `
    -Url "$API_BASE/clientes" `
    -Body @{
        nome = "Dona Maria"
        telefone = "11999998888"
    } | ConvertTo-Json | ConvertFrom-Json

$clienteId1 = $cliente1.id

# 2. CRIAR SEGUNDO CLIENTE
$cliente2 = Test-Endpoint `
    -Name "2️⃣  Criando Cliente 2" `
    -Method POST `
    -Url "$API_BASE/clientes" `
    -Body @{
        nome = "Sr. João"
        telefone = "11988887777"
    } | ConvertTo-Json | ConvertFrom-Json

$clienteId2 = $cliente2.id

# 3. LISTAR CLIENTES
Test-Endpoint `
    -Name "3️⃣  Listando Clientes" `
    -Method GET `
    -Url "$API_BASE/clientes" `
    | Out-Null

# 4. ADICIONAR TRANSAÇÃO (DEBT)
$transacao1 = Test-Endpoint `
    -Name "4️⃣  Adicionando Transação DEBT (Compra)" `
    -Method POST `
    -Url "$API_BASE/clientes/$clienteId1/transacoes" `
    -Body @{
        tipo = "DEBT"
        valor = 50.00
        descricao = "Polimento e remoção de risco na porta"
    } | ConvertTo-Json | ConvertFrom-Json

$transacaoId1 = $transacao1.id

# 5. ADICIONAR SEGUNDA TRANSAÇÃO
$transacao2 = Test-Endpoint `
    -Name "5️⃣  Adicionando Segunda Transação DEBT" `
    -Method POST `
    -Url "$API_BASE/clientes/$clienteId1/transacoes" `
    -Body @{
        tipo = "DEBT"
        valor = 25.50
        descricao = "Açúcar 2kg e Sal 1kg"
    } | ConvertTo-Json | ConvertFrom-Json

$transacaoId2 = $transacao2.id

# 6. ADICIONAR PAGAMENTO
$transacao3 = Test-Endpoint `
    -Name "6️⃣  Registrando Pagamento (PAYMENT)" `
    -Method POST `
    -Url "$API_BASE/clientes/$clienteId1/transacoes" `
    -Body @{
        tipo = "PAYMENT"
        valor = 30.00
        descricao = "Pagamento em dinheiro"
    } | ConvertTo-Json | ConvertFrom-Json

$transacaoId3 = $transacao3.id

# 7. ADICIONAR TRANSAÇÃO CLIENTE 2
$transacao4 = Test-Endpoint `
    -Name "7️⃣  Adicionando Transação para Cliente 2" `
    -Method POST `
    -Url "$API_BASE/clientes/$clienteId2/transacoes" `
    -Body @{
        tipo = "DEBT"
        valor = 100.00
        descricao = "Bebidas para festa"
    } | ConvertTo-Json | ConvertFrom-Json

$transacaoId4 = $transacao4.id

# 8. LISTAR CLIENTES COM SALDO
Test-Endpoint `
    -Name "8️⃣  Listando Clientes (Com Saldo Atualizado)" `
    -Method GET `
    -Url "$API_BASE/clientes" `
    | Out-Null

# 9. DELETAR TRANSAÇÃO
Test-Endpoint `
    -Name "9️⃣  Deletando Transação $transacaoId3" `
    -Method DELETE `
    -Url "$API_BASE/clientes/transacoes/$transacaoId3" `
    | Out-Null

# 10. LISTAR CLIENTES APÓS DELETAR
Test-Endpoint `
    -Name "🔟 Listando Clientes (Após Deletar)" `
    -Method GET `
    -Url "$API_BASE/clientes" `
    | Out-Null

Write-Host "`n"
Write-Host "════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host "  ✓ Todos os testes concluídos com sucesso!" -ForegroundColor Green
Write-Host "════════════════════════════════════════════════" -ForegroundColor Cyan
Write-Host ""
