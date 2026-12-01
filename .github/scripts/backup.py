import os
import json
import smtplib
from decimal import Decimal
from datetime import datetime, date
from email.message import EmailMessage
import psycopg2
from psycopg2.extras import RealDictCursor

def json_serial(obj):
    """Serializador para tipos de dados especiais do PostgreSQL."""
    if isinstance(obj, (datetime, date)):
        return obj.isoformat()
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Tipo {type(obj)} não serializável")

def main():
    db_host = os.environ.get("DB_HOST", "").strip()
    db_port = int(os.environ.get("DB_PORT", "5432"))
    db_name = os.environ.get("DB_NAME", "postgres")
    db_user = os.environ.get("DB_USER", "").strip()
    db_pass = os.environ.get("DB_PASSWORD", "").strip()

    gmail_user = os.environ.get("GMAIL_USER", "").strip()
    gmail_pass = os.environ.get("GMAIL_PASSWORD", "").replace(" ", "").strip()
    dest_email = os.environ.get("DESTINATION_EMAIL", gmail_user).strip()

    if not db_host or not db_user or not db_pass:
        raise ValueError("As variáveis DB_HOST, DB_USER e DB_PASSWORD devem ser configuradas nos Secrets do GitHub!")
    if not gmail_user or not gmail_pass:
        raise ValueError("As variáveis GMAIL_USER e GMAIL_PASSWORD devem ser informadas nos Secrets do GitHub!")

    print(f"[*] Conectando ao Supabase PostgreSQL ({db_host})...")
    conn = psycopg2.connect(
        host=db_host,
        port=db_port,
        dbname=db_name,
        user=db_user,
        password=db_pass,
        sslmode="require"
    )

    with conn.cursor(cursor_factory=RealDictCursor) as cur:
        # 1. Configurações da loja
        cur.execute("SELECT * FROM configuracao_loja LIMIT 1;")
        loja_row = cur.fetchone()
        loja = dict(loja_row) if loja_row else {}

        # 2. Usuários
        cur.execute("SELECT id, nome, usuario, senha, administrador, ativo, data_registro FROM usuario ORDER BY id;")
        usuarios = [dict(r) for r in cur.fetchall()]

        # 3. Clientes
        cur.execute("""
            SELECT id, nome, cpf, telefone, email, endereco, limite_credito, credito_disponivel,
                   data_pagamento, dia_vencimento, ativo, data_registro, data_atualizacao
            FROM cliente
            ORDER BY id;
        """)
        clientes = [dict(r) for r in cur.fetchall()]

        # 4. Transações
        cur.execute("""
            SELECT id, cliente_id, tipo, valor, descricao, data_registro, operador, forma_pagamento
            FROM transacao
            ORDER BY data_registro DESC;
        """)
        todas_transacoes = cur.fetchall()

    conn.close()
    print(f"[*] Dados obtidos: {len(clientes)} clientes e {len(todas_transacoes)} transações.")

    # Agrupar transações por cliente
    transacoes_por_cliente = {}
    for t in todas_transacoes:
        cid = t.get("cliente_id")
        t_dict = dict(t)
        if "forma_pagamento" in t_dict and "formaPagamento" not in t_dict:
            t_dict["formaPagamento"] = t_dict["forma_pagamento"]
        transacoes_por_cliente.setdefault(cid, []).append(t_dict)

    total_saldo_devedor = Decimal("0.00")
    total_clientes_com_debito = 0

    for c in clientes:
        cid = c.get("id")
        c_historico = transacoes_por_cliente.get(cid, [])
        c["historico"] = c_historico

        # Cálculo do saldo devedor
        saldo = Decimal("0.00")
        for t in c_historico:
            tipo = str(t.get("tipo", ""))
            val = Decimal(str(t.get("valor", 0)))
            if tipo == "DEBT":
                saldo += val
            elif tipo == "PAYMENT":
                saldo -= val
        if saldo < 0:
            saldo = Decimal("0.00")

        if saldo > 0:
            total_saldo_devedor += saldo
            total_clientes_com_debito += 1

    agora = datetime.now()
    data_formatada = agora.strftime("%d/%m/%Y %H:%M:%S")
    nome_loja = loja.get("nome_loja") or "SIM CAR RISCOS E MOSSAS"

    estatisticas = {
        "totalClientes": len(clientes),
        "totalClientesComDebito": total_clientes_com_debito,
        "totalTransacoes": len(todas_transacoes),
        "totalSaldoDevedor": float(total_saldo_devedor),
        "dataGeracaoFormatada": data_formatada
    }

    backup_payload = {
        "versao": "1.0",
        "sistema": "SIM CAR RISCOS E MOSSAS",
        "dataGeracao": agora.isoformat(),
        "estatisticas": estatisticas,
        "loja": loja,
        "usuarios": usuarios,
        "clientes": clientes
    }

    # Salva arquivo JSON
    nome_arquivo = f"backup-simcar-{agora.strftime('%Y-%m-%d_%H-%M-%S')}.json"
    json_bytes = json.dumps(backup_payload, indent=2, ensure_ascii=False, default=json_serial).encode("utf-8")

    with open(nome_arquivo, "wb") as f:
        f.write(json_bytes)

    print(f"[*] Arquivo de backup salvo com sucesso: {nome_arquivo} ({len(json_bytes)} bytes)")

    # Monta e-mail
    print(f"[*] Preparando e-mail para {dest_email}...")
    msg = EmailMessage()
    msg["Subject"] = f"📦 Backup Diário ({data_formatada}) - {nome_loja}"
    msg["From"] = f"{nome_loja} Backup <{gmail_user}>"
    msg["To"] = dest_email

    corpo_html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px;">
        <div style="background-color: #0f172a; padding: 18px 24px; border-radius: 8px; color: #ffffff; text-align: center;">
            <h2 style="margin: 0; font-size: 20px; color: #38bdf8;">🚗 {nome_loja}</h2>
            <p style="margin: 6px 0 0; font-size: 13px; color: #94a3b8;">Backup Diário Automático via GitHub Actions</p>
        </div>

        <div style="padding: 20px 0;">
            <p style="font-size: 14px; color: #334155;">Olá, este é o seu backup diário automático com todos os clientes, serviços e histórico financeiro.</p>

            <div style="background-color: #ffffff; padding: 16px; border-radius: 8px; border: 1px solid #cbd5e1; margin: 16px 0;">
                <h3 style="margin: 0 0 12px; font-size: 15px; color: #1e293b; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px;">📊 Resumo dos Dados</h3>
                <ul style="list-style: none; padding: 0; margin: 0; font-size: 14px; color: #475569; line-height: 1.8;">
                    <li>📅 <b>Data e Hora:</b> {data_formatada}</li>
                    <li>👥 <b>Total de Clientes:</b> {len(clientes)} (com débito: {total_clientes_com_debito})</li>
                    <li>💳 <b>Lançamentos Financeiros:</b> {len(todas_transacoes)} transações</li>
                    <li>💰 <b>Saldo Devedor Total:</b> <span style="color: #e11d48; font-weight: bold;">R$ {float(total_saldo_devedor):,.2f}</span></li>
                </ul>
            </div>

            <div style="background-color: #ecfdf5; border-left: 4px solid #10b981; padding: 12px 16px; border-radius: 4px; margin-bottom: 16px;">
                <p style="margin: 0; font-size: 13px; color: #065f46;">
                    <b>✅ Arquivo em Anexo:</b> <code>{nome_arquivo}</code><br/>
                    Em caso de pane ou troca de banco, basta carregar este arquivo no sistema para recuperar 100% dos dados.
                </p>
            </div>
        </div>

        <div style="text-align: center; font-size: 12px; color: #94a3b8; border-top: 1px solid #e2e8f0; padding-top: 14px;">
            SIM CAR RISCOS E MOSSAS &bull; GitHub Actions &bull; Diariamente às 02:00
        </div>
    </div>
    """

    msg.set_content(f"Backup de {nome_loja} gerado em {data_formatada}. Arquivo em anexo: {nome_arquivo}")
    msg.add_alternative(corpo_html, subtype="html")

    msg.add_attachment(
        json_bytes,
        maintype="application",
        subtype="json",
        filename=nome_arquivo
    )

    print("[*] Conectando ao servidor SMTP do Gmail (smtp.gmail.com:587)...")
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as server:
        server.starttls()
        server.login(gmail_user, gmail_pass)
        server.send_message(msg)

    print(f"[✓] E-mail enviado com sucesso para {dest_email}!")

if __name__ == "__main__":
    main()
