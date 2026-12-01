package com.simcarriscosemossas.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.simcarriscosemossas.entity.Orcamento;

@Repository
public interface OrcamentoRepository extends JpaRepository<Orcamento, Long> {

    @Override
    @Query("SELECT DISTINCT o FROM Orcamento o LEFT JOIN FETCH o.itens ORDER BY o.numero DESC, o.id DESC")
    List<Orcamento> findAll();

    @Query("SELECT o FROM Orcamento o LEFT JOIN FETCH o.itens WHERE o.id = :id")
    Optional<Orcamento> findByIdWithItens(@Param("id") Long id);

    @Query("SELECT COALESCE(MAX(o.numero), 0) FROM Orcamento o")
    Integer findMaxNumero();

    boolean existsByNumero(Integer numero);

    List<Orcamento> findByFuncionarioId(Long funcionarioId);
}
