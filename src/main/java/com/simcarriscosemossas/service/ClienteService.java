package com.simcarriscosemossas.service;

import com.simcarriscosemossas.entity.Cliente;
import com.simcarriscosemossas.repository.ClienteRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.Optional;

@Service
public class ClienteService {

    @Autowired
    private ClienteRepository clienteRepository;

    public List<Cliente> listarTodos() {
        return clienteRepository.findAll();
    }

    public Cliente obterPorId(Long id) {
        Optional<Cliente> cliente = clienteRepository.findById(id);
        return cliente.orElse(null);
    }

    public Cliente obterPorCpf(String cpf) {
        Optional<Cliente> cliente = clienteRepository.findByCpf(cpf);
        return cliente.orElse(null);
    }

    public Cliente obterPorNome(String nome) {
        Optional<Cliente> cliente = clienteRepository.findByNome(nome);
        return cliente.orElse(null);
    }

    public Cliente salvar(Cliente cliente) {
        if (cliente.getId() == null) {
            // Novo cliente
            return clienteRepository.save(cliente);
        } else {
            // Atualizar cliente existente
            Cliente clienteExistente = obterPorId(cliente.getId());
            if (clienteExistente != null) {
                clienteExistente.setNome(cliente.getNome());
                clienteExistente.setCpf(cliente.getCpf());
                clienteExistente.setTelefone(cliente.getTelefone());
                clienteExistente.setEmail(cliente.getEmail());
                clienteExistente.setEndereco(cliente.getEndereco());
                clienteExistente.setVeiculo(cliente.getVeiculo());
                clienteExistente.setPlaca(cliente.getPlaca());
                clienteExistente.setCor(cliente.getCor());
                clienteExistente.setAnoFabricacao(cliente.getAnoFabricacao());
                clienteExistente.setObservacoes(cliente.getObservacoes());
                clienteExistente.setLimiteCredito(cliente.getLimiteCredito());
                clienteExistente.setCreditoDisponivel(cliente.getCreditoDisponivel());
                clienteExistente.setAtivo(cliente.getAtivo());
                return clienteRepository.save(clienteExistente);
            }
        }
        return null;
    }

    public void deletar(Long id) {
        clienteRepository.deleteById(id);
    }

    public boolean cpfExiste(String cpf) {
        return clienteRepository.findByCpf(cpf).isPresent();
    }

    public boolean clienteAtivo(Long id) {
        Cliente cliente = obterPorId(id);
        return cliente != null && cliente.getAtivo();
    }
}
