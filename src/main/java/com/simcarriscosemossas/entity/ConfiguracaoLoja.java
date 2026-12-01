package com.simcarriscosemossas.entity;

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
@Table(name = "configuracao_loja")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ConfiguracaoLoja {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 200)
    private String chavePix;

    @Column(length = 150)
    private String beneficiarioPix;

    @Column(length = 150)
    private String nomeLoja;

    @Column(length = 150)
    private String emailBackup;

    @Column(nullable = false)
    private LocalDateTime dataAtualizacao;

    @PrePersist
    @PreUpdate
    protected void onUpdate() {
        this.dataAtualizacao = LocalDateTime.now();
    }
}
