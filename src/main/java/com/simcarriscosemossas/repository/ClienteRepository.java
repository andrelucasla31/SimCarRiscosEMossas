package com.simcarriscosemossas.repository;

import com.simcarriscosemossas.entity.Cliente;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClienteRepository extends JpaRepository<Cliente, Long> {
    Optional<Cliente> findByCpf(String cpf);
    Optional<Cliente> findByNome(String nome);

    @Override
    @Query("SELECT DISTINCT c FROM Cliente c LEFT JOIN FETCH c.historico ORDER BY c.nome ASC")
    List<Cliente> findAll();
}
