package com.simcarriscosemossas.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import com.simcarriscosemossas.entity.enums.TipoTransacao;
import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "cliente")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Cliente {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(unique = true, length = 20)
    private String cpf;

    @Column(length = 20)
    private String telefone;

    @Column(length = 100)
    private String email;

    @Column(length = 250)
    private String endereco;

    @Column(length = 150)
    private String veiculo;

    @Column(length = 20)
    private String placa;

    @Column(length = 50)
    private String cor;

    @Column(length = 20)
    private String anoFabricacao;

    @Column(length = 500)
    private String observacoes;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal limiteCredito;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal creditoDisponivel;

    @Column
    private LocalDate dataPagamento;

    @Column
    private Integer diaVencimento;

    @Column(nullable = false)
    private Boolean ativo;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataRegistro;

    @Column(nullable = false)
    private LocalDateTime dataAtualizacao;

    @OneToMany(mappedBy = "cliente", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private List<Transacao> historico = new ArrayList<>();

    @Transient
    public BigDecimal getSaldoDevedor() {
        if (historico == null || historico.isEmpty()) {
            return BigDecimal.ZERO;
        }

        BigDecimal saldo = BigDecimal.ZERO;
        for (Transacao transacao : historico) {
            if (transacao == null || transacao.getTipo() == null || transacao.getValor() == null) {
                continue;
            }

            if (transacao.getTipo() == TipoTransacao.DEBT) {
                saldo = saldo.add(transacao.getValor());
            } else if (transacao.getTipo() == TipoTransacao.PAYMENT) {
                saldo = saldo.subtract(transacao.getValor());
            }
        }

        return saldo.compareTo(BigDecimal.ZERO) < 0 ? BigDecimal.ZERO : saldo;
    }

    @PrePersist
    protected void onCreate() {
        if (this.limiteCredito == null) {
            this.limiteCredito = BigDecimal.ZERO;
        }
        if (this.creditoDisponivel == null) {
            this.creditoDisponivel = this.limiteCredito;
        }
        this.dataRegistro = LocalDateTime.now();
        this.dataAtualizacao = LocalDateTime.now();
        this.ativo = true;
    }

    @PreUpdate
    protected void onUpdate() {
        this.dataAtualizacao = LocalDateTime.now();
    }
}
