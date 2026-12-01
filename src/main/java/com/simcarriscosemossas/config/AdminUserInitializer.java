package com.simcarriscosemossas.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.simcarriscosemossas.entity.Usuario;
import com.simcarriscosemossas.repository.UsuarioRepository;

@Configuration
public class AdminUserInitializer {

    @Bean
    CommandLineRunner createAdminUser(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.username:admin}") String adminUsername,
            @Value("${app.admin.password}") String adminPassword) {
        return args -> {
            usuarioRepository.findByUsuario(adminUsername).ifPresentOrElse(
                adminExistente -> {
                    if (adminExistente.getAdministrador() == null || !adminExistente.getAdministrador()) {
                        adminExistente.setAdministrador(true);
                        usuarioRepository.save(adminExistente);
                    }
                },
                () -> {
                    Usuario admin = Usuario.builder()
                            .nome("Administrador")
                            .usuario(adminUsername)
                            .senha(passwordEncoder.encode(adminPassword))
                            .ativo(true)
                            .administrador(true)
                            .build();
                    usuarioRepository.save(admin);
                }
            );
        };
    }
}
