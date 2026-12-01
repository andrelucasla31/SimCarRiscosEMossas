package com.simcarriscosemossas.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "funcionario")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Funcionario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String nome;

    @Column(unique = true, length = 20)
    private String cpf;

    @Column(length = 150)
    private String pix;

    @Column(nullable = false, length = 30)
    private String telefone;

    @Column(length = 250)
    private String endereco;

    @Column(length = 120)
    private String especialidade;

    @Column(precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal valorMaoDeObra = BigDecimal.ZERO;

    @Column(length = 500)
    private String observacoes;

    @Column(nullable = false)
    @Builder.Default
    private Boolean ativo = true;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataRegistro;

    @Column(nullable = false)
    private LocalDateTime dataAtualizacao;

    @PrePersist
    protected void onCreate() {
        LocalDateTime agora = LocalDateTime.now();
        if (this.dataRegistro == null) {
            this.dataRegistro = agora;
        }
        this.dataAtualizacao = agora;
        if (this.ativo == null) {
            this.ativo = true;
        }
        if (this.valorMaoDeObra == null) {
            this.valorMaoDeObra = BigDecimal.ZERO;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.dataAtualizacao = LocalDateTime.now();
        if (this.ativo == null) {
            this.ativo = true;
        }
        if (this.valorMaoDeObra == null) {
            this.valorMaoDeObra = BigDecimal.ZERO;
        }
    }
}
