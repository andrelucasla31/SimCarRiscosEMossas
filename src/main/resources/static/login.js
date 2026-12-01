const loginForm = document.getElementById('login-form');
const usernameInput = document.getElementById('login-username');
const passwordInput = document.getElementById('login-password');
const loginError = document.getElementById('login-error');
const submitBtn = loginForm.querySelector('button[type="submit"]');

usernameInput.focus();

loginForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const username = usernameInput.value.trim();
    const password = passwordInput.value;

    loginError.classList.add('hidden');
    const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '';
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Entrando...';
    }

    try {
        const body = new URLSearchParams({ usuario: username, senha: password });
        const response = await fetch('/api/usuarios/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body,
            credentials: 'same-origin'
        });

        if (response.ok) {
            if (submitBtn) {
                submitBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Carregando dados...';
            }
            window.location.replace('index.html');
            return;
        }

        const data = await response.json().catch(() => ({}));
        if (data.message) {
            loginError.innerText = data.message;
        } else {
            loginError.innerText = 'Usuário ou senha inválidos.';
        }
    } catch (error) {
        console.error(error);
        loginError.innerText = 'Erro ao conectar ao servidor.';
    }

    if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalBtnHtml;
    }
    loginError.classList.remove('hidden');
    passwordInput.select();
});
