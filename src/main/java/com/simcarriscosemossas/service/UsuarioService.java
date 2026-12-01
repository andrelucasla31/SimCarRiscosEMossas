package com.simcarriscosemossas.service;

import java.util.List;
import java.util.Optional;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.repository.UsuarioRepository;

@Service
public class UsuarioService {

    @Autowired
    private UsuarioRepository usuarioRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    public List<Usuario> listarTodos() {
        return usuarioRepository.findAll();
    }

    public Usuario obterPorId(Long id) {
        Optional<Usuario> usuario = usuarioRepository.findById(id);
        return usuario.orElse(null);
    }

    public Usuario obterPorUsuario(String usuario) {
        Optional<Usuario> usuarioOptional = usuarioRepository.findByUsuario(usuario);
        return usuarioOptional.orElse(null);
    }

    public Usuario salvar(Usuario usuario) {
        if (usuario.getUsuario() == null || usuario.getUsuario().trim().length() < 3) {
            throw new IllegalArgumentException("O nome de usuário deve conter no mínimo 3 caracteres.");
        }
        if (!usuario.getUsuario().trim().matches("^[a-zA-Z0-9._-]+$")) {
            throw new IllegalArgumentException("O login deve conter apenas letras, números e os caracteres . _ -");
        }
        if (usuario.getNome() != null && usuario.getNome().trim().length() > 150) {
            throw new IllegalArgumentException("O nome completo não pode exceder 150 caracteres.");
        }

        if (usuario.getId() == null) {
            if (usuarioExiste(usuario.getUsuario().trim())) {
                throw new IllegalArgumentException("Nome de usuário já cadastrado.");
            }
            if (usuario.getSenha() == null || usuario.getSenha().trim().length() < 6) {
                throw new IllegalArgumentException("A senha deve conter no mínimo 6 caracteres.");
            }
            usuario.setUsuario(usuario.getUsuario().trim().toLowerCase());
            usuario.setNome(usuario.getNome() != null ? usuario.getNome().trim() : usuario.getUsuario());
            usuario.setSenha(passwordEncoder.encode(usuario.getSenha().trim()));
            if (usuario.getAdministrador() == null) {
                usuario.setAdministrador(false);
            }
            if (usuario.getAtivo() == null) {
                usuario.setAtivo(true);
            }
            return usuarioRepository.save(usuario);
        } else {
            // Atualizar usuário existente
            Usuario usuarioExistente = obterPorId(usuario.getId());
            if (usuarioExistente != null) {
                String loginLimpo = usuario.getUsuario().trim().toLowerCase();
                // Se mudou o login, verificar se já está em uso por outro
                Optional<Usuario> comMesmoLogin = usuarioRepository.findByUsuario(loginLimpo);
                if (comMesmoLogin.isPresent() && !comMesmoLogin.get().getId().equals(usuario.getId())) {
                    throw new IllegalArgumentException("Nome de usuário já está em uso por outra conta.");
                }

                if (usuario.getNome() != null && !usuario.getNome().trim().isEmpty()) {
                    usuarioExistente.setNome(usuario.getNome().trim());
                }
                usuarioExistente.setUsuario(loginLimpo);
                
                // Apenas atualizar senha se ela foi fornecida e não está vazia
                if (usuario.getSenha() != null && !usuario.getSenha().trim().isEmpty()) {
                    if (usuario.getSenha().trim().length() < 6) {
                        throw new IllegalArgumentException("A nova senha deve conter no mínimo 6 caracteres.");
                    }
                    usuarioExistente.setSenha(passwordEncoder.encode(usuario.getSenha().trim()));
                }
                
                if (usuario.getAdministrador() != null) {
                    usuarioExistente.setAdministrador(usuario.getAdministrador());
                }
                if (usuario.getAtivo() != null) {
                    usuarioExistente.setAtivo(usuario.getAtivo());
                }
                return usuarioRepository.save(usuarioExistente);
            }
        }
        return null;
    }

    public void deletar(Long id) {
        usuarioRepository.deleteById(id);
    }

    public Usuario autenticar(String usuario, String senha) {
        Usuario usuarioEncontrado = obterPorUsuario(usuario);
        
        if (usuarioEncontrado != null && usuarioEncontrado.getAtivo()) {
            if (passwordEncoder.matches(senha, usuarioEncontrado.getSenha())) {
                return usuarioEncontrado;
            }
        }
        return null;
    }

    public boolean usuarioExiste(String usuario) {
        return usuarioRepository.findByUsuario(usuario).isPresent();
    }

    public boolean usuarioAtivo(Long id) {
        Usuario usuario = obterPorId(id);
        return usuario != null && usuario.getAtivo();
    }
}
