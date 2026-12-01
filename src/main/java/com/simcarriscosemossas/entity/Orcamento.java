package com.simcarriscosemossas.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "orcamento")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Orcamento {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Integer numero;

    @Column
    private Long clienteId;

    @Column(nullable = false, length = 150)
    private String clienteNome;

    @Column(length = 30)
    private String clienteTelefone;

    @Column(length = 250)
    private String clienteEndereco;

    @Column(length = 150)
    private String veiculo;

    @Column(length = 20)
    private String placa;

    @Column(length = 50)
    private String cor;

    @Column(length = 20)
    private String anoFabricacao;

    @Column(length = 30)
    private String quilometragem;

    @Column
    private Long funcionarioId;

    @Column(length = 100)
    private String responsavel;

    @Column(precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal valorMaoDeObraFuncionario = BigDecimal.ZERO;

    @Column
    @Builder.Default
    private Boolean maoDeObraFuncionarioPaga = false;

    @Column
    private LocalDateTime dataPagamentoFuncionario;

    @Column
    @Builder.Default
    private Boolean lancadoFinanceiro = false;

    @Column
    @Builder.Default
    private Boolean pago = false;

    @Column(length = 50)
    private String formaPagamentoRecebida;

    @Column
    private LocalDateTime dataPagamento;

    @Column
    private LocalDate dataEntrada;

    @Column
    private LocalDate dataRetirada;

    @OneToMany(mappedBy = "orcamento", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("ordem ASC, id ASC")
    @Builder.Default
    private List<OrcamentoItem> itens = new ArrayList<>();

    @Column(nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal servicosTerceiros = BigDecimal.ZERO;

    @Column(nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal materialUsado = BigDecimal.ZERO;

    @Column(nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal maoDeObra = BigDecimal.ZERO;

    @Column(nullable = false, precision = 10, scale = 2)
    @Builder.Default
    private BigDecimal totalGeral = BigDecimal.ZERO;

    @Column(length = 100)
    private String formaPagamento;

    @Column(nullable = false)
    @Builder.Default
    private Integer validadeDias = 30;

    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "PENDENTE";

    @Column(length = 500)
    private String observacoes;

    @Column(length = 100)
    private String operador;

    @Column(nullable = false, updatable = false)
    private LocalDateTime dataRegistro;

    @Column(nullable = false)
    private LocalDateTime dataAtualizacao;

    public void recalcularTotalGeral() {
        BigDecimal somaItens = BigDecimal.ZERO;
        if (itens != null) {
            for (OrcamentoItem item : itens) {
                if (item != null && item.getValor() != null) {
                    somaItens = somaItens.add(item.getValor());
                }
            }
        }
        BigDecimal terceiros = servicosTerceiros != null ? servicosTerceiros : BigDecimal.ZERO;
        BigDecimal material = materialUsado != null ? materialUsado : BigDecimal.ZERO;
        BigDecimal maoObra = maoDeObra != null ? maoDeObra : BigDecimal.ZERO;
        this.totalGeral = somaItens.add(terceiros).add(material).add(maoObra);
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime agora = LocalDateTime.now();
        if (this.dataRegistro == null) {
            this.dataRegistro = agora;
        }
        this.dataAtualizacao = agora;
        if (this.validadeDias == null || this.validadeDias <= 0) {
            this.validadeDias = 30;
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "PENDENTE";
        }
        if (this.servicosTerceiros == null) this.servicosTerceiros = BigDecimal.ZERO;
        if (this.materialUsado == null) this.materialUsado = BigDecimal.ZERO;
        if (this.maoDeObra == null) this.maoDeObra = BigDecimal.ZERO;
        if (this.valorMaoDeObraFuncionario == null) this.valorMaoDeObraFuncionario = BigDecimal.ZERO;
        if (this.maoDeObraFuncionarioPaga == null) this.maoDeObraFuncionarioPaga = false;
        if (this.lancadoFinanceiro == null) this.lancadoFinanceiro = false;
        if (this.pago == null) this.pago = false;
        recalcularTotalGeral();
    }

    @PreUpdate
    protected void onUpdate() {
        this.dataAtualizacao = LocalDateTime.now();
        recalcularTotalGeral();
    }
}
