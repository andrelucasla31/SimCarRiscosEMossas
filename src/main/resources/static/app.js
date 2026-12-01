const API_URL = '';

// GLOBAL APP STATE
let customers = [];
let activeCustomerId = null;
let funcionariosList = [];
let activeFuncionarioId = null;
let pendingWhatsAppUrl = '';
let currentUserIsAdmin = false;
let currentMainTab = 'orcamentos';
let systemUsersList = [];
let storeConfig = {
    chavePix: '',
    beneficiarioPix: '',
    nomeLoja: 'SIM CAR RISCOS E MOSSAS'
};

// FORMAS DE PAGAMENTO DA OFICINA (DINHEIRO, PIX, CRÉDITO, DÉBITO)
let currentQuickPaymentMethod = 'DINHEIRO';
let currentModalPaymentMethod = 'DINHEIRO';

function getPaymentMethodName(method) {
    if (!method) return 'Dinheiro';
    const m = String(method).toUpperCase();
    if (m === 'PIX') return 'Pix';
    if (m === 'CREDITO') return 'Cartão de Crédito';
    if (m === 'DEBITO') return 'Cartão de Débito';
    if (m === 'TRANSFERENCIA') return 'Transferência';
    if (m === 'TICKET') return 'Ticket';
    return 'Dinheiro';
}

function getPaymentMethodLabel(method) {
    if (!method) return null;
    const m = String(method).toUpperCase();
    if (m === 'PIX') {
        return { label: 'Pix', icon: 'fa-brands fa-pix', cls: 'bg-teal-50 text-teal-700 border-teal-200' };
    }
    if (m === 'CREDITO') {
        return { label: 'Crédito', icon: 'fa-regular fa-credit-card', cls: 'bg-blue-50 text-blue-700 border-blue-200' };
    }
    if (m === 'DEBITO') {
        return { label: 'Débito', icon: 'fa-solid fa-credit-card', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
    }
    if (m === 'DINHEIRO') {
        return { label: 'Dinheiro', icon: 'fa-solid fa-money-bill-wave', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    if (m === 'TICKET') {
        return { label: 'Ticket', icon: 'fa-solid fa-ticket', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
    return { label: method, icon: 'fa-solid fa-receipt', cls: 'bg-slate-50 text-slate-700 border-slate-200' };
}

function setQuickPaymentMethod(method) {
    currentQuickPaymentMethod = method;
    const buttons = {
        DINHEIRO: document.getElementById('quick-method-dinheiro'),
        PIX: document.getElementById('quick-method-pix'),
        CREDITO: document.getElementById('quick-method-credito'),
        DEBITO: document.getElementById('quick-method-debito')
    };

    const activeCls = 'py-1.5 px-1 rounded-lg bg-white text-emerald-900 shadow-2xs font-extrabold flex items-center justify-center gap-1 transition';
    const inactiveCls = 'py-1.5 px-1 rounded-lg text-emerald-700 hover:bg-emerald-200/60 font-semibold flex items-center justify-center gap-1 transition';

    Object.entries(buttons).forEach(([key, btn]) => {
        if (btn) btn.className = method === key ? activeCls : inactiveCls;
    });

    setModalPaymentMethod(method);
}

function setModalPaymentMethod(method) {
    currentModalPaymentMethod = method;
    const inputHidden = document.getElementById('modal-input-payment-method');
    if (inputHidden) inputHidden.value = method;

    const options = {
        DINHEIRO: document.getElementById('modal-pay-opt-dinheiro'),
        PIX: document.getElementById('modal-pay-opt-pix'),
        CREDITO: document.getElementById('modal-pay-opt-credito'),
        DEBITO: document.getElementById('modal-pay-opt-debito')
    };

    const activeCls = 'p-2 rounded-xl border-2 border-emerald-500 bg-emerald-50/70 text-emerald-800 flex flex-col items-center justify-center gap-1 cursor-pointer transition select-none shadow-xs font-bold text-xs ring-2 ring-emerald-500/20';
    const inactiveCls = 'p-2 rounded-xl border-2 border-slate-200 bg-white text-slate-700 flex flex-col items-center justify-center gap-1 cursor-pointer transition select-none font-bold text-xs hover:border-slate-300';

    Object.entries(options).forEach(([key, opt]) => {
        if (opt) opt.className = method === key ? activeCls : inactiveCls;
    });
}

// DATA DE SERVIÇO RÁPIDA
let currentQuickDebtDate = '';

function getTodayIsoDate() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function setQuickDebtDate(val) {
    currentQuickDebtDate = val || getTodayIsoDate();
    const input = document.getElementById('quick-debt-date');
    if (input) input.value = currentQuickDebtDate;
}

function setQuickDebtDateToday() {
    setQuickDebtDate(getTodayIsoDate());
    showToast('Data do serviço redefinida para Hoje.', 'info');
}

function setTransactionDatePreset(preset) {
    const input = document.getElementById('input-trans-date');
    if (!input) return;
    const now = new Date();
    if (preset === 'today') {
        input.value = getTodayIsoDate();
    } else if (preset === 'yesterday') {
        now.setDate(now.getDate() - 1);
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        input.value = `${y}-${m}-${d}`;
    }
}

function normalizeCustomer(cliente) {
    const history = (cliente.historico || []).map((transacao) => ({
        id: String(transacao.id),
        type: transacao.tipo,
        amount: Number(transacao.valor || 0),
        description: transacao.descricao || 'Lançamento',
        operator: transacao.operador || 'Sistema',
        date: transacao.dataRegistro || new Date().toISOString(),
        paymentMethod: transacao.formaPagamento || null
    }));

    return {
        id: String(cliente.id),
        name: cliente.nome || 'Cliente',
        phone: cliente.telefone || '',
        cpf: cliente.cpf || '',
        email: cliente.email || '',
        address: cliente.endereco || '',
        vehicle: cliente.veiculo || '',
        plate: cliente.placa || '',
        color: cliente.cor || '',
        year: cliente.anoFabricacao || '',
        notes: cliente.observacoes || '',
        limit: Number(cliente.limiteCredito || 0),
        available: Number(cliente.creditoDisponivel || 0),
        dueDate: cliente.dataPagamento || null,
        dueDay: cliente.diaVencimento ? Number(cliente.diaVencimento) : null,
        history: history
    };
}

// LOAD APP ON START
window.onload = function () {
    loadCurrentUser();
    loadStoredData();
    initQuickDebtDate();
};

function initQuickDebtDate() {
    currentQuickDebtDate = getTodayIsoDate();
    const qdd = document.getElementById('quick-debt-date');
    if (qdd) qdd.value = currentQuickDebtDate;
}

function loadCurrentUser() {
    fetch(`${API_URL}/api/usuarios/me`, { credentials: 'same-origin' })
        .then(async (response) => {
            if (!response.ok) {
                throw new Error('AUTH_REQUIRED');
            }
            const data = await response.json();
            currentUserIsAdmin = data.admin === true;

            const newUserBtn = document.getElementById('new-user-button');
            const pixBtn = document.getElementById('pix-config-button');
            const tabUsersBtn = document.getElementById('tab-btn-usuarios');
            const btnDeleteCustomer = document.getElementById('btn-delete-customer');
            const btnDeleteFunc = document.getElementById('btn-delete-funcionario');
            const modalUserShortcut = document.getElementById('modal-customer-user-shortcut');

            if (currentUserIsAdmin) {
                [newUserBtn, pixBtn, tabUsersBtn, btnDeleteCustomer, btnDeleteFunc, modalUserShortcut].forEach((el) => {
                    if (el) {
                        el.classList.remove('hidden');
                        el.classList.add('flex');
                    }
                });
            } else {
                [newUserBtn, pixBtn, tabUsersBtn, btnDeleteCustomer, btnDeleteFunc, modalUserShortcut].forEach((el) => {
                    if (el) {
                        el.classList.add('hidden');
                        el.classList.remove('flex');
                    }
                });
            }
        })
        .catch((error) => {
            if (error.message === 'AUTH_REQUIRED') {
                window.location.replace('login.html');
            }
        });
}

function loadPixConfig() {
    fetch(`${API_URL}/api/configuracoes/pix`)
        .then(async (response) => {
            if (response.ok) {
                storeConfig = await response.json();
            }
        })
        .catch((err) => console.error('Erro ao buscar configuração do PIX:', err));
}

function logout() {
    fetch(`${API_URL}/api/usuarios/logout`, {
        method: 'POST',
        credentials: 'same-origin'
    })
        .catch((error) => console.error(error))
        .finally(() => window.location.replace('login.html'));
}

async function loadStoredData() {
    loadPixConfig();
    await Promise.all([fetchCustomersData(), fetchFuncionariosData(), loadOrcamentos()]);
}

async function fetchCustomersData() {
    try {
        const response = await fetch(`${API_URL}/api/clientes`, { credentials: 'same-origin' });
        if (!response.ok) {
            if (response.status === 401) {
                throw new Error('AUTH_REQUIRED');
            }
            throw new Error('Não foi possível carregar os clientes.');
        }
        const data = await response.json();
        customers = Array.isArray(data) ? data.map(normalizeCustomer) : [];
        renderCustomerList(document.getElementById('search-input')?.value || '');
        popularSelectClientesOrcamento();
        updateGlobalStats();

        if (activeCustomerId && customers.some((c) => c.id === activeCustomerId)) {
            selectCustomer(activeCustomerId);
        } else if (customers.length > 0 && !activeCustomerId) {
            selectCustomer(customers[0].id);
        }

        if (currentMainTab === 'financeiro') {
            renderFinanceiroDashboard();
        }
    } catch (error) {
        console.error(error);
        if (error.message === 'AUTH_REQUIRED') {
            window.location.replace('login.html');
            return;
        }
        showToast('Erro ao buscar clientes da API.', 'error');
        customers = [];
        renderCustomerList();
        updateGlobalStats();
    }
}

// CALCULATE CUSTOMER BALANCE (SALDO A RECEBER)
function calculateBalance(customer) {
    if (!customer.history) return 0;
    const balance = customer.history.reduce((total, trans) => {
        if (trans.type === 'DEBT') return total + trans.amount;
        if (trans.type === 'PAYMENT') return total - trans.amount;
        return total;
    }, 0);
    return Math.max(0, balance);
}

// FORMAT CURRENCY BR
function formatMoney(amount) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount || 0);
}

// FORMAT DATE SHORT BR
function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// DUE DATE CALCULATION & STATUS (PREVISÃO DE PAGAMENTO)
function getDueDateInfo(customer, balance = 0) {
    if (!customer || (!customer.dueDate && !customer.dueDay)) {
        return {
            hasDueDate: false,
            dateLabel: 'Não definida',
            statusLabel: 'A combinar',
            statusType: 'none',
            diffDays: null
        };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let targetDate = null;
    let dateLabel = '';

    if (customer.dueDate) {
        const parts = customer.dueDate.split('-');
        if (parts.length === 3) {
            const y = parseInt(parts[0], 10);
            const m = parseInt(parts[1], 10) - 1;
            const d = parseInt(parts[2], 10);
            targetDate = new Date(y, m, d);
            targetDate.setHours(0, 0, 0, 0);
            const dd = String(d).padStart(2, '0');
            const mm = String(m + 1).padStart(2, '0');
            dateLabel = `${dd}/${mm}/${y}`;
        }
    } else if (customer.dueDay) {
        const day = customer.dueDay;
        const curYear = today.getFullYear();
        const curMonth = today.getMonth();
        const curDay = today.getDate();

        const daysInCurMonth = new Date(curYear, curMonth + 1, 0).getDate();
        const validDayThisMonth = Math.min(day, daysInCurMonth);
        const thisMonthDueDate = new Date(curYear, curMonth, validDayThisMonth, 23, 59, 59, 999);

        let targetMonth = curMonth;
        let targetYear = curYear;

        if (curDay > day) {
            if (balance <= 0) {
                targetMonth = curMonth + 1;
            } else if (customer.history && customer.history.length > 0) {
                let debtUpToThisDueDate = 0;
                let totalPayments = 0;
                customer.history.forEach((trans) => {
                    const tDate = new Date(trans.date);
                    if (trans.type === 'DEBT' && tDate <= thisMonthDueDate) {
                        debtUpToThisDueDate += Number(trans.amount || 0);
                    } else if (trans.type === 'PAYMENT') {
                        totalPayments += Number(trans.amount || 0);
                    }
                });
                const unpaidPastDebt = Math.max(0, debtUpToThisDueDate - totalPayments);
                if (unpaidPastDebt <= 0.009) {
                    targetMonth = curMonth + 1;
                }
            } else {
                targetMonth = curMonth + 1;
            }

            if (targetMonth > 11) {
                targetMonth = 0;
                targetYear++;
            }
        } else if (curDay <= day && balance > 0 && customer.history && customer.history.length > 0) {
            let prevMonth = curMonth - 1;
            let prevYear = curYear;
            if (prevMonth < 0) {
                prevMonth = 11;
                prevYear--;
            }
            const daysInPrevMonth = new Date(prevYear, prevMonth + 1, 0).getDate();
            const validPrevDay = Math.min(day, daysInPrevMonth);
            const prevMonthDueDate = new Date(prevYear, prevMonth, validPrevDay, 23, 59, 59, 999);

            let debtUpToPrevDue = 0;
            let totalPayments = 0;
            customer.history.forEach((trans) => {
                const tDate = new Date(trans.date);
                if (trans.type === 'DEBT' && tDate <= prevMonthDueDate) {
                    debtUpToPrevDue += Number(trans.amount || 0);
                } else if (trans.type === 'PAYMENT') {
                    totalPayments += Number(trans.amount || 0);
                }
            });
            const unpaidFromPrev = Math.max(0, debtUpToPrevDue - totalPayments);
            if (unpaidFromPrev > 0.009) {
                targetMonth = prevMonth;
                targetYear = prevYear;
            }
        }

        const daysInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
        const validDay = Math.min(day, daysInMonth);
        targetDate = new Date(targetYear, targetMonth, validDay);
        targetDate.setHours(0, 0, 0, 0);

        const dd = String(validDay).padStart(2, '0');
        const mm = String(targetMonth + 1).padStart(2, '0');
        dateLabel = `Todo dia ${day} (${dd}/${mm})`;
    }

    if (!targetDate || isNaN(targetDate.getTime())) {
        return {
            hasDueDate: false,
            dateLabel: 'Não definida',
            statusLabel: 'A combinar',
            statusType: 'none',
            diffDays: null
        };
    }

    const diffMs = targetDate.getTime() - today.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (balance <= 0) {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: 'Quitado',
            statusType: 'paid',
            diffDays: diffDays
        };
    }

    if (diffDays < 0) {
        const overdueDays = Math.abs(diffDays);
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: `Atrasado há ${overdueDays} dia${overdueDays > 1 ? 's' : ''}`,
            statusType: 'overdue',
            diffDays: diffDays
        };
    } else if (diffDays === 0) {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: 'Previsto p/ HOJE',
            statusType: 'today',
            diffDays: 0
        };
    } else if (diffDays <= 3) {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: `Previsto em ${diffDays} dia${diffDays > 1 ? 's' : ''}`,
            statusType: 'soon',
            diffDays: diffDays
        };
    } else {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: `Previsto em ${diffDays} dias`,
            statusType: 'ok',
            diffDays: diffDays
        };
    }
}

// RENDER CUSTOMER LIST
function renderCustomerList(filterText = '') {
    const listEl = document.getElementById('customer-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    const term = (filterText || '').trim().toLowerCase();
    const filtered = customers.filter((c) => {
        if (!term) return true;
        return (
            (c.name || '').toLowerCase().includes(term) ||
            (c.phone || '').toLowerCase().includes(term) ||
            (c.vehicle || '').toLowerCase().includes(term) ||
            (c.plate || '').toLowerCase().includes(term) ||
            (c.cpf || '').toLowerCase().includes(term)
        );
    });

    const countEl = document.getElementById('customer-count');
    if (countEl) countEl.innerText = `${filtered.length} de ${customers.length}`;

    if (filtered.length === 0) {
        listEl.innerHTML = `
            <div class="p-6 text-center text-slate-400 text-sm">
                Nenhum cliente encontrado.
            </div>
        `;
        return;
    }

    filtered.forEach((customer) => {
        const balance = calculateBalance(customer);
        const isSelected = customer.id === activeCustomerId;

        const card = document.createElement('div');
        card.className = `p-3.5 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between gap-2 border-l-4 ${
            isSelected ? 'bg-blue-50/70 border-blue-600' : 'border-transparent'
        }`;
        card.onclick = () => selectCustomer(customer.id);

        const initials = (customer.name || 'CL').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'CL';
        const dueInfo = getDueDateInfo(customer, balance);
        const veiculoBadge = [customer.vehicle, customer.plate].filter(Boolean).join(' • ');

        let dueBadgeHtml = '';
        if (dueInfo.hasDueDate && balance > 0) {
            if (dueInfo.statusType === 'overdue') {
                dueBadgeHtml = `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-200 mt-1"><i class="fa-regular fa-calendar-xmark"></i> ${dueInfo.statusLabel}</span>`;
            } else if (dueInfo.statusType === 'today' || dueInfo.statusType === 'soon') {
                dueBadgeHtml = `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 mt-1"><i class="fa-regular fa-calendar-check"></i> ${dueInfo.statusLabel}</span>`;
            }
        }

        card.innerHTML = `
            <div class="flex items-center gap-3 min-w-0">
                <div class="w-9 h-9 rounded-xl ${balance > 0 ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'} font-bold text-xs flex items-center justify-center shrink-0">
                    ${initials}
                </div>
                <div class="min-w-0">
                    <h4 class="font-bold text-slate-900 text-sm leading-tight truncate">
                        ${escapeHtml(customer.name)}
                    </h4>
                    <span class="text-[11px] text-slate-400 font-medium block">${escapeHtml(customer.phone)}</span>
                    ${veiculoBadge ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100 mt-1 truncate max-w-full"><i class="fa-solid fa-car text-[9px]"></i> ${escapeHtml(veiculoBadge)}</span>` : ''}
                    ${dueBadgeHtml ? `<div class="block">${dueBadgeHtml}</div>` : ''}
                </div>
            </div>
            <div class="text-right shrink-0">
                <span class="font-extrabold text-sm ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'} block">
                    ${formatMoney(balance)}
                </span>
                <span class="text-[10px] ${balance > 0 ? 'text-rose-500 font-bold' : 'text-slate-400 font-semibold'} uppercase">
                    ${balance > 0 ? 'A receber' : 'Quitado'}
                </span>
            </div>
        `;

        listEl.appendChild(card);
    });
}

// FILTER CUSTOMERS SEARCH
function filterCustomers() {
    const val = document.getElementById('search-input').value;
    const clearBtn = document.getElementById('clear-search-btn');

    if (val.length > 0) {
        clearBtn.classList.remove('hidden');
    } else {
        clearBtn.classList.add('hidden');
    }

    renderCustomerList(val);
}

function clearSearch() {
    document.getElementById('search-input').value = '';
    document.getElementById('clear-search-btn').classList.add('hidden');
    renderCustomerList();
}

function scrollToCustomerList() {
    const searchEl = document.getElementById('search-input');
    if (searchEl) {
        searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchEl.focus();
    }
}

// SELECT CUSTOMER FOR DETAIL VIEW
function selectCustomer(id) {
    activeCustomerId = String(id);
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    renderCustomerList(document.getElementById('search-input')?.value || '');

    document.getElementById('empty-state').classList.add('hidden');
    const detailCard = document.getElementById('customer-detail-card');
    detailCard.classList.remove('hidden');
    detailCard.classList.add('flex');

    if (window.innerWidth < 1024 && currentMainTab === 'clientes') {
        setTimeout(() => {
            detailCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    }

    const initials = (customer.name || 'CL').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'CL';
    document.getElementById('customer-avatar').innerText = initials;
    document.getElementById('customer-name').innerText = customer.name;
    document.getElementById('customer-phone').innerHTML = `<i class="fa-brands fa-whatsapp text-emerald-500 font-bold"></i> ${escapeHtml(customer.phone)}`;

    const extraInfoEl = document.getElementById('customer-extra-info');
    if (extraInfoEl) {
        const extras = [
            customer.cpf ? `CPF/CNPJ: ${customer.cpf}` : '',
            customer.email ? customer.email : '',
            customer.address ? customer.address : ''
        ].filter(Boolean);
        if (extras.length > 0) {
            extraInfoEl.textContent = extras.join(' • ');
            extraInfoEl.classList.remove('hidden');
        } else {
            extraInfoEl.classList.add('hidden');
        }
    }

    const vehicleSummaryEl = document.getElementById('customer-vehicle-summary');
    if (vehicleSummaryEl) {
        const vehicleParts = [
            customer.vehicle,
            customer.plate ? `Placa: ${customer.plate}` : '',
            customer.color,
            customer.year
        ].filter(Boolean);
        vehicleSummaryEl.textContent = vehicleParts.length > 0
            ? vehicleParts.join(' • ')
            : 'Nenhum veículo principal cadastrado';
    }

    const notesSummaryEl = document.getElementById('customer-notes-summary');
    if (notesSummaryEl) {
        if (customer.notes) {
            notesSummaryEl.textContent = `Obs.: ${customer.notes}`;
            notesSummaryEl.classList.remove('hidden');
        } else {
            notesSummaryEl.classList.add('hidden');
        }
    }

    const balance = calculateBalance(customer);
    const balanceEl = document.getElementById('customer-balance');
    balanceEl.innerText = formatMoney(balance);
    balanceEl.className = balance > 0 ? 'text-xl sm:text-2xl font-black text-rose-600' : 'text-xl sm:text-2xl font-black text-emerald-600';

    const btnPayTotal = document.getElementById('btn-quick-pay-total');
    const btnCustomPay = document.getElementById('btn-custom-pay');
    const payBadge = document.getElementById('payment-badge-status');

    if (balance <= 0) {
        if (btnPayTotal) btnPayTotal.disabled = true;
        if (btnCustomPay) btnCustomPay.disabled = true;
        if (payBadge) {
            payBadge.innerText = 'Sem Pendências';
            payBadge.className = 'text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-bold';
        }
    } else {
        if (btnPayTotal) btnPayTotal.disabled = false;
        if (btnCustomPay) btnCustomPay.disabled = false;
        if (payBadge) {
            payBadge.innerText = 'Abate Saldo';
            payBadge.className = 'text-[10px] bg-emerald-200/60 text-emerald-800 px-2 py-0.5 rounded-full font-bold';
        }
    }

    // Exibir Previsão de Pagamento
    const dueInfo = getDueDateInfo(customer, balance);
    const dueDateBadgeEl = document.getElementById('customer-due-date-badge');
    const dueStatusBadgeEl = document.getElementById('customer-due-status-badge');

    if (dueInfo.hasDueDate) {
        dueDateBadgeEl.innerText = dueInfo.dateLabel;
        dueStatusBadgeEl.innerText = dueInfo.statusLabel;
        if (dueInfo.statusType === 'overdue') {
            dueDateBadgeEl.className = 'text-xs sm:text-sm font-extrabold text-rose-600 block';
            dueStatusBadgeEl.className = 'text-[10px] sm:text-[11px] font-bold text-rose-600 block';
        } else if (dueInfo.statusType === 'today' || dueInfo.statusType === 'soon') {
            dueDateBadgeEl.className = 'text-xs sm:text-sm font-extrabold text-amber-700 block';
            dueStatusBadgeEl.className = 'text-[10px] sm:text-[11px] font-bold text-amber-600 block';
        } else if (dueInfo.statusType === 'paid') {
            dueDateBadgeEl.className = 'text-xs sm:text-sm font-extrabold text-slate-700 block';
            dueStatusBadgeEl.className = 'text-[10px] sm:text-[11px] font-semibold text-emerald-600 block';
        } else {
            dueDateBadgeEl.className = 'text-xs sm:text-sm font-extrabold text-slate-700 block';
            dueStatusBadgeEl.className = 'text-[10px] sm:text-[11px] font-medium text-slate-500 block';
        }
    } else {
        dueDateBadgeEl.innerText = 'Não definida';
        dueDateBadgeEl.className = 'text-xs sm:text-sm font-extrabold text-slate-700 block';
        dueStatusBadgeEl.innerText = 'A combinar';
        dueStatusBadgeEl.className = 'text-[10px] sm:text-[11px] font-semibold text-slate-400 block';
    }

    renderCustomerOrcamentos(customer);
    renderTransactionHistory(customer);
    renderMonthlyBreakdown(customer);
    updateGlobalStats();
}

function renderCustomerOrcamentos(customer) {
    const container = document.getElementById('customer-orcamentos-list');
    const countEl = document.getElementById('customer-orc-count');
    if (!container) return;

    const cleanPhone = (customer.phone || '').replace(/\D/g, '');
    const relacionados = orcamentosList.filter((o) => {
        if (o.clienteId && String(o.clienteId) === String(customer.id)) return true;
        const oPhone = (o.clienteTelefone || '').replace(/\D/g, '');
        if (cleanPhone && oPhone && cleanPhone === oPhone) return true;
        return false;
    });

    if (countEl) countEl.textContent = `${relacionados.length} registro(s)`;

    if (relacionados.length === 0) {
        container.innerHTML = `
            <div class="p-4 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                Nenhum orçamento ou O.S. vinculado a este cliente ainda.
            </div>
        `;
        return;
    }

    container.innerHTML = relacionados.map((o) => {
        const badge = getOrcamentoStatusBadge(o.status);
        const numFmt = formatNumeroOrcamento(o.numero);
        const veiculoInfo = [o.veiculo, o.placa].filter(Boolean).join(' • ') || 'Veículo não informado';
        return `
            <div onclick="abrirOrcamentoDoCliente(${o.id})"
                class="p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer transition flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xs font-black text-slate-900">O.S. Nº ${numFmt}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}">${badge.label}</span>
                        ${o.pago ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Pago</span>' : ((o.status || '').toUpperCase() === 'CONCLUIDO' ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">Não Pago</span>' : '')}
                    </div>
                    <p class="text-xs text-slate-600 font-medium truncate mt-0.5">${escapeHtml(veiculoInfo)}</p>
                </div>
                <div class="text-right shrink-0">
                    <strong class="text-sm font-black text-blue-700 block">${formatMoney(Number(o.totalGeral || 0))}</strong>
                    <span class="text-[10px] text-slate-400">${o.dataEntrada ? formatDateBr(o.dataEntrada) : formatDateBr(o.dataRegistro)}</span>
                </div>
            </div>
        `;
    }).join('');
}

function abrirOrcamentoDoCliente(orcId) {
    switchMainTab('orcamentos');
    setTimeout(() => selecionarOrcamento(orcId), 50);
}

function criarOrcamentoParaClienteAtivo() {
    if (!activeCustomerId) return;
    const customerId = activeCustomerId;
    switchMainTab('orcamentos');
    novoOrcamento().then(() => {
        const select = document.getElementById('orc-select-cliente');
        if (select) {
            select.value = customerId;
        }
        preencherClienteNoOrcamento(customerId);
    });
}

// RENDER HISTORY LIST
function renderTransactionHistory(customer) {
    const listEl = document.getElementById('transaction-history-list');
    listEl.innerHTML = '';

    const history = customer.history || [];
    document.getElementById('history-count').innerText = `${history.length} lançamentos`;

    if (history.length === 0) {
        listEl.innerHTML = `
            <div class="p-4 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                Nenhum serviço ou pagamento registrado para este cliente ainda.
            </div>
        `;
        return;
    }

    const sorted = [...history].sort((a, b) => new Date(b.date) - new Date(a.date));

    sorted.forEach((trans) => {
        const isDebt = trans.type === 'DEBT';
        const item = document.createElement('div');
        item.className = `p-3 rounded-xl border flex items-center justify-between ${
            isDebt ? 'bg-blue-50/40 border-blue-100' : 'bg-emerald-50/40 border-emerald-100'
        }`;

        const methodBadge = (!isDebt && trans.paymentMethod)
            ? (() => {
                const info = getPaymentMethodLabel(trans.paymentMethod);
                return info ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${info.cls}"><i class="${info.icon}"></i> ${info.label}</span>` : '';
            })()
            : '';

        item.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-lg ${isDebt ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'} flex items-center justify-center text-xs shrink-0">
                    <i class="fa-solid ${isDebt ? 'fa-wrench' : 'fa-hand-holding-dollar'}"></i>
                </div>
                <div>
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <p class="font-bold text-slate-800 text-xs">${escapeHtml(trans.description || (isDebt ? 'Serviço de oficina' : 'Pagamento recebido'))}</p>
                        ${methodBadge}
                    </div>
                    <span class="text-[10px] text-slate-400">${formatDate(trans.date)} • por <strong class="text-slate-600 font-semibold">${escapeHtml(trans.operator || 'Sistema')}</strong></span>
                </div>
            </div>
            <div class="text-right flex items-center gap-2">
                <span class="font-extrabold text-sm ${isDebt ? 'text-blue-700' : 'text-emerald-600'}">
                    ${isDebt ? '+' : '-'} ${formatMoney(trans.amount)}
                </span>
                ${currentUserIsAdmin ? `
                <button onclick="deleteTransaction('${trans.id}')" title="Excluir Lançamento (Admin)" class="text-slate-300 hover:text-rose-500 p-1 transition">
                    <i class="fa-regular fa-trash-can text-xs"></i>
                </button>` : ''}
            </div>
        `;

        listEl.appendChild(item);
    });
}

// QUICK PAY TOTAL BALANCE
function payTotalBalance() {
    if (!activeCustomerId) return;
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    const currentBalance = calculateBalance(customer);
    if (currentBalance <= 0) {
        showToast('Este cliente já está com todos os serviços quitados!', 'info');
        return;
    }

    const methodName = getPaymentMethodName(currentQuickPaymentMethod);
    const payload = {
        tipo: 'PAYMENT',
        valor: Number(currentBalance.toFixed(2)),
        descricao: `Quitação de serviços (${methodName})`,
        formaPagamento: currentQuickPaymentMethod,
        dataRegistro: `${getTodayIsoDate()}T${new Date().toTimeString().slice(0, 8)}`
    };

    fetch(`${API_URL}/api/clientes/${activeCustomerId}/transacoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Falha ao registrar pagamento.');
            }
            const savedTransacao = await response.json();
            customer.history.push({
                id: String(savedTransacao.id),
                type: savedTransacao.tipo,
                amount: Number(savedTransacao.valor || currentBalance),
                description: savedTransacao.descricao || payload.descricao,
                operator: savedTransacao.operador || 'Sistema',
                date: savedTransacao.dataRegistro || payload.dataRegistro,
                paymentMethod: savedTransacao.formaPagamento || currentQuickPaymentMethod
            });

            selectCustomer(activeCustomerId);
            updateGlobalStats();
            showToast(`Saldo quitado via ${methodName} (${formatMoney(currentBalance)})!`, 'success');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível registrar o pagamento.', 'error');
        });
}

// DELETE TRANSACTION (ADMIN ONLY)
function deleteTransaction(transId) {
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem excluir lançamentos do histórico.', 'error');
        return;
    }
    if (!activeCustomerId) return;
    if (!window.confirm('Excluir este lançamento do histórico financeiro?\nO saldo e resumo serão recalculados.')) return;

    fetch(`${API_URL}/api/clientes/transacoes/${transId}`, {
        method: 'DELETE'
    })
        .then(async (response) => {
            if (response.status === 403) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Apenas administradores podem excluir lançamentos.');
            }
            if (!response.ok) {
                throw new Error('Falha ao excluir lançamento.');
            }

            const customer = customers.find((c) => c.id === activeCustomerId);
            if (customer) {
                customer.history = customer.history.filter((t) => t.id !== String(transId));
            }
            selectCustomer(activeCustomerId);
            updateGlobalStats();
            showToast('Lançamento removido com sucesso.', 'info');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível remover o lançamento.', 'error');
        });
}

// GLOBAL STATS UPDATE & DUE ALERTS
function updateGlobalStats() {
    let totalReceber = 0;
    let devedoresCount = 0;
    const dueAlerts = [];

    customers.forEach((c) => {
        const bal = calculateBalance(c);
        if (bal > 0) {
            totalReceber += bal;
            devedoresCount++;

            const dueInfo = getDueDateInfo(c, bal);
            if (dueInfo.statusType === 'overdue' || dueInfo.statusType === 'today' || dueInfo.statusType === 'soon') {
                dueAlerts.push({
                    customer: c,
                    balance: bal,
                    dueInfo: dueInfo
                });
            }
        }
    });

    const elTotalReceber = document.getElementById('stat-total-receber');
    const elDevedores = document.getElementById('stat-total-devedores');
    const elTotalReceberMob = document.getElementById('stat-total-receber-mobile');
    const elDevedoresMob = document.getElementById('stat-total-devedores-mobile');

    if (elTotalReceber) elTotalReceber.innerText = formatMoney(totalReceber);
    if (elDevedores) elDevedores.innerText = devedoresCount;
    if (elTotalReceberMob) elTotalReceberMob.innerText = formatMoney(totalReceber);
    if (elDevedoresMob) elDevedoresMob.innerText = `${devedoresCount} clientes`;

    const osAtivas = orcamentosList.filter((o) => (o.status || '').toUpperCase() === 'APROVADO').length;
    const elOsAtivas = document.getElementById('stat-os-ativas');
    if (elOsAtivas) elOsAtivas.innerText = osAtivas;

    const alertsContainer = document.getElementById('due-alerts-container');
    const alertsBadge = document.getElementById('due-alerts-badge');
    const alertsList = document.getElementById('due-alerts-list');

    if (!alertsContainer || !alertsBadge || !alertsList) return;

    if (dueAlerts.length > 0) {
        const priorityOrder = { overdue: 1, today: 2, soon: 3 };
        dueAlerts.sort((a, b) => {
            const pA = priorityOrder[a.dueInfo.statusType] || 4;
            const pB = priorityOrder[b.dueInfo.statusType] || 4;
            if (pA !== pB) return pA - pB;
            return (a.dueInfo.diffDays || 0) - (b.dueInfo.diffDays || 0);
        });

        alertsBadge.innerText = `${dueAlerts.length} pendência${dueAlerts.length > 1 ? 's' : ''}`;
        const hasOverdue = dueAlerts.some((a) => a.dueInfo.statusType === 'overdue');
        alertsBadge.className = hasOverdue
            ? 'bg-rose-600 text-white text-[10px] px-2 py-0.5 rounded-full font-extrabold'
            : 'bg-amber-500 text-white text-[10px] px-2 py-0.5 rounded-full font-extrabold';

        alertsList.innerHTML = '';
        dueAlerts.forEach((item) => {
            const c = item.customer;
            const bal = item.balance;
            const info = item.dueInfo;
            const isOverdue = info.statusType === 'overdue';
            const isToday = info.statusType === 'today';

            const chip = document.createElement('button');
            chip.type = 'button';
            chip.onclick = () => selectCustomer(c.id);
            chip.className = `px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition active:scale-95 shadow-xs ${
                isOverdue
                    ? 'bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300'
                    : (isToday
                        ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 ring-2 ring-amber-400'
                        : 'bg-white hover:bg-amber-50 text-amber-900 border border-amber-200')
            }`;

            chip.innerHTML = `
                <i class="fa-solid ${isOverdue ? 'fa-triangle-exclamation text-rose-600' : 'fa-clock text-amber-600'}"></i>
                <span>${escapeHtml(c.name)}</span>
                <span class="font-extrabold opacity-90">(${formatMoney(bal)})</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded-md font-extrabold ${isOverdue ? 'bg-rose-600 text-white' : 'bg-amber-600 text-white'}">
                    ${info.statusLabel}
                </span>
            `;
            alertsList.appendChild(chip);
        });

        alertsContainer.classList.remove('hidden');
    } else {
        alertsContainer.classList.add('hidden');
        alertsList.innerHTML = '';
    }
}

// TRANSACTION MODAL (SERVIÇO / PAGAMENTO)
function openTransactionModal(type, prefillDesc = '') {
    if (!activeCustomerId) return;
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    const currentBalance = calculateBalance(customer);

    if (type === 'PAYMENT' && currentBalance <= 0) {
        showToast('Este cliente já está sem pendências financeiras!', 'info');
        return;
    }

    document.getElementById('transaction-type').value = type;
    const titleEl = document.getElementById('modal-transaction-title');
    const subtitleEl = document.getElementById('modal-transaction-subtitle');
    const btnSubmit = document.getElementById('btn-submit-trans');
    const amountInput = document.getElementById('input-trans-amount');
    const descInput = document.getElementById('input-trans-desc');
    const descLabel = document.getElementById('label-trans-desc');
    const maxHintEl = document.getElementById('trans-max-hint');
    const helperEl = document.getElementById('trans-helper-text');
    const methodContainer = document.getElementById('payment-method-container');
    const dateInput = document.getElementById('input-trans-date');
    const dateLabel = document.getElementById('label-trans-date');
    const dateHint = document.getElementById('trans-date-hint');

    amountInput.value = '';
    descInput.value = prefillDesc || '';

    if (type === 'DEBT') {
        if (methodContainer) methodContainer.classList.add('hidden');
        titleEl.innerText = 'Lançar Serviço / Cobrança';
        if (subtitleEl) {
            const vehicleTag = [customer.vehicle, customer.plate].filter(Boolean).join(' • ');
            subtitleEl.innerText = `Cliente: ${customer.name}${vehicleTag ? ' (' + vehicleTag + ')' : ''}`;
            subtitleEl.classList.remove('hidden');
        }
        if (maxHintEl) maxHintEl.classList.add('hidden');
        amountInput.removeAttribute('max');
        amountInput.placeholder = '0,00';
        if (descLabel) descLabel.innerText = 'Descrição do Serviço';
        descInput.placeholder = 'Ex: Polimento geral, pintura para-choque, martelinho...';
        if (helperEl) {
            helperEl.innerText = 'O valor será adicionado ao saldo a receber do cliente.';
        }
        if (dateLabel) dateLabel.innerText = 'Data do Serviço *';
        if (dateHint) dateHint.innerText = 'Data de execução ou lançamento';
        if (dateInput) dateInput.value = currentQuickDebtDate || getTodayIsoDate();
        btnSubmit.className = 'w-1/2 bg-blue-600 hover:bg-blue-500 text-white font-bold py-2.5 rounded-xl text-sm transition shadow-md';
        btnSubmit.innerText = 'Confirmar Lançamento';
    } else {
        if (methodContainer) {
            methodContainer.classList.remove('hidden');
            setModalPaymentMethod(currentQuickPaymentMethod || 'DINHEIRO');
        }
        titleEl.innerText = 'Registrar Pagamento';
        if (subtitleEl) {
            subtitleEl.innerText = `Cliente: ${customer.name}`;
            subtitleEl.classList.remove('hidden');
        }
        if (maxHintEl) {
            maxHintEl.innerText = `Saldo pendente: ${formatMoney(currentBalance)}`;
            maxHintEl.classList.remove('hidden');
        }
        amountInput.max = currentBalance.toFixed(2);
        amountInput.placeholder = `Até ${currentBalance.toFixed(2)}`;
        if (descLabel) descLabel.innerText = 'Observação do Pagamento (Opcional)';
        descInput.placeholder = 'Ex: Pagamento O.S. Nº 0012 via Pix';
        if (helperEl) {
            helperEl.innerText = `Valor máximo para quitação: ${formatMoney(currentBalance)}.`;
        }
        if (dateLabel) dateLabel.innerText = 'Data do Recebimento *';
        if (dateHint) dateHint.innerText = 'Data em que o pagamento foi recebido';
        if (dateInput) dateInput.value = getTodayIsoDate();
        btnSubmit.className = 'w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-sm transition shadow-md';
        btnSubmit.innerText = 'Confirmar Recebimento';
    }

    document.getElementById('modal-transaction').classList.remove('hidden');
    setTimeout(() => amountInput.focus(), 100);
}

function closeTransactionModal() {
    document.getElementById('modal-transaction').classList.add('hidden');
}

function handleSaveTransaction(e) {
    e.preventDefault();
    const type = document.getElementById('transaction-type').value;
    const amount = parseFloat(document.getElementById('input-trans-amount').value);
    const desc = document.getElementById('input-trans-desc').value.trim();

    if (!amount || amount <= 0) {
        showToast('Informe um valor válido!', 'error');
        return;
    }

    if (!activeCustomerId) {
        showToast('Selecione um cliente antes de registrar o lançamento.', 'error');
        return;
    }

    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    const currentBalance = calculateBalance(customer);

    if (type === 'PAYMENT') {
        if (currentBalance <= 0) {
            showToast('Este cliente já está com a conta quitada!', 'info');
            return;
        }
        if (amount > currentBalance + 0.001) {
            showToast(`O valor recebido (${formatMoney(amount)}) não pode ultrapassar o saldo pendente (${formatMoney(currentBalance)}).`, 'warning');
            return;
        }
    }

    const paymentMethod = type === 'PAYMENT'
        ? (document.getElementById('modal-input-payment-method')?.value || 'DINHEIRO')
        : null;

    const defaultDesc = type === 'DEBT'
        ? 'Serviço de oficina'
        : `Pagamento recebido (${getPaymentMethodName(paymentMethod)})`;

    const dateVal = document.getElementById('input-trans-date')?.value || getTodayIsoDate();
    const now = new Date();
    const timePart = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const customDateIso = `${dateVal}T${timePart}`;

    const payload = {
        tipo: type,
        valor: amount,
        descricao: desc || defaultDesc,
        formaPagamento: paymentMethod,
        dataRegistro: customDateIso
    };

    fetch(`${API_URL}/api/clientes/${activeCustomerId}/transacoes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Falha ao salvar lançamento.');
            }

            const savedTransacao = await response.json();
            customer.history.push({
                id: String(savedTransacao.id),
                type: savedTransacao.tipo,
                amount: Number(savedTransacao.valor || 0),
                description: savedTransacao.descricao || payload.descricao,
                operator: savedTransacao.operador || 'Sistema',
                date: savedTransacao.dataRegistro || customDateIso,
                paymentMethod: savedTransacao.formaPagamento || paymentMethod
            });

            selectCustomer(activeCustomerId);
            closeTransactionModal();
            showToast(
                type === 'DEBT'
                    ? `Serviço de ${formatMoney(amount)} lançado!`
                    : `Recebimento de ${formatMoney(amount)} via ${getPaymentMethodName(paymentMethod)} registrado!`,
                'success'
            );
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível salvar o lançamento.', 'error');
        });
}

// AUXILIARES PARA PREVISÃO DE PAGAMENTO
function calculateDueDateIso(dueDay, cycleType = 'NEXT_MONTH') {
    if (!dueDay) return null;
    const day = parseInt(dueDay, 10);
    if (isNaN(day) || day < 1 || day > 31) return null;

    const now = new Date();
    let targetYear = now.getFullYear();
    let targetMonth = now.getMonth();

    if (cycleType === 'NEXT_MONTH') {
        targetMonth += 1;
        if (targetMonth > 11) {
            targetMonth = 0;
            targetYear += 1;
        }
    }

    const daysInTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
    const validDay = Math.min(day, daysInTargetMonth);
    const y = targetYear;
    const m = String(targetMonth + 1).padStart(2, '0');
    const d = String(validDay).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function updateQuickDueDayShortcuts(val) {
    const shortcuts = document.getElementById('quick-due-day-shortcuts');
    if (!shortcuts) return;
    const parsed = parseInt(val, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 31) {
        shortcuts.classList.add('hidden');
        return;
    }

    const dateThis = calculateDueDateIso(parsed, 'THIS_MONTH');
    const dateNext = calculateDueDateIso(parsed, 'NEXT_MONTH');

    const fmtThis = dateThis ? `${dateThis.split('-')[2]}/${dateThis.split('-')[1]}` : '';
    const fmtNext = dateNext ? `${dateNext.split('-')[2]}/${dateNext.split('-')[1]}` : '';

    const btnThis = document.getElementById('btn-shortcut-this-month');
    const btnNext = document.getElementById('btn-shortcut-next-month');

    if (btnThis) btnThis.innerText = `Neste Mês (${fmtThis})`;
    if (btnNext) btnNext.innerText = `Próximo Mês (${fmtNext})`;

    shortcuts.classList.remove('hidden');
}

function setQuickDueDateShortcut(cycle) {
    const dayVal = document.getElementById('input-quick-due-day')?.value;
    if (!dayVal) return;
    const iso = calculateDueDateIso(dayVal, cycle === 'this' ? 'THIS_MONTH' : 'NEXT_MONTH');
    if (iso) {
        const inputDate = document.getElementById('input-quick-due-date');
        if (inputDate) inputDate.value = iso;
    }
}

function openNewCustomerModal() {
    document.getElementById('modal-customer-title').innerText = 'Cadastrar Novo Cliente';
    document.getElementById('customer-form').reset();
    document.getElementById('customer-id').value = '';
    document.getElementById('modal-customer').classList.remove('hidden');
    setTimeout(() => document.getElementById('input-customer-name').focus(), 100);
}

function openEditCustomerModal() {
    if (!activeCustomerId) return;
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    document.getElementById('modal-customer-title').innerText = 'Editar Cliente e Veículo';
    document.getElementById('customer-id').value = customer.id;
    document.getElementById('input-customer-name').value = customer.name || '';
    document.getElementById('input-customer-phone').value = customer.phone || '';
    document.getElementById('input-customer-cpf').value = customer.cpf || '';
    document.getElementById('input-customer-email').value = customer.email || '';
    document.getElementById('input-customer-address').value = customer.address || '';
    document.getElementById('input-customer-vehicle').value = customer.vehicle || '';
    document.getElementById('input-customer-plate').value = customer.plate || '';
    document.getElementById('input-customer-color').value = customer.color || '';
    document.getElementById('input-customer-year').value = customer.year || '';
    document.getElementById('input-customer-notes').value = customer.notes || '';

    document.getElementById('modal-customer').classList.remove('hidden');
}

function deleteActiveCustomer() {
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem excluir clientes do sistema.', 'error');
        return;
    }
    if (!activeCustomerId) return;
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer || !window.confirm(`Excluir permanentemente o cliente "${customer.name}"?\nEsta ação apagará também o histórico financeiro.`)) return;

    fetch(`${API_URL}/api/clientes/${activeCustomerId}`, { method: 'DELETE' })
        .then(async (response) => {
            if (response.status === 403) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Apenas administradores podem excluir clientes.');
            }
            if (!response.ok) {
                throw new Error('Falha ao excluir cliente.');
            }

            customers = customers.filter((c) => c.id !== activeCustomerId);
            activeCustomerId = null;
            document.getElementById('customer-detail-card').classList.add('hidden');
            document.getElementById('customer-detail-card').classList.remove('flex');
            document.getElementById('empty-state').classList.remove('hidden');
            renderCustomerList();
            popularSelectClientesOrcamento();
            updateGlobalStats();
            showToast('Cliente excluído com sucesso.', 'info');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível excluir o cliente.', 'error');
        });
}

function closeCustomerModal() {
    document.getElementById('modal-customer').classList.add('hidden');
}

async function handleSaveCustomer(e) {
    e.preventDefault();
    const name = document.getElementById('input-customer-name').value.trim();
    const phone = document.getElementById('input-customer-phone').value.trim();

    if (!name || !phone) {
        showToast('Preencha o nome e o telefone/WhatsApp do cliente.', 'error');
        return;
    }

    const customerId = document.getElementById('customer-id').value;
    const isEditing = customerId !== '';
    const currentCustomer = isEditing ? customers.find((c) => c.id === customerId) : null;

    const payload = {
        nome: name,
        telefone: phone,
        cpf: document.getElementById('input-customer-cpf')?.value.trim() || null,
        email: document.getElementById('input-customer-email')?.value.trim() || null,
        endereco: document.getElementById('input-customer-address')?.value.trim() || null,
        veiculo: document.getElementById('input-customer-vehicle')?.value.trim() || null,
        placa: (document.getElementById('input-customer-plate')?.value.trim() || '').toUpperCase() || null,
        cor: document.getElementById('input-customer-color')?.value.trim() || null,
        anoFabricacao: document.getElementById('input-customer-year')?.value.trim() || null,
        observacoes: document.getElementById('input-customer-notes')?.value.trim() || null,
        limiteCredito: 0,
        dataPagamento: isEditing ? (currentCustomer?.dueDate || null) : null,
        diaVencimento: isEditing ? (currentCustomer?.dueDay || null) : null
    };

    try {
        const response = await fetch(isEditing ? `${API_URL}/api/clientes/${customerId}` : `${API_URL}/api/clientes`, {
            method: isEditing ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Falha ao salvar cliente.');
        }

        const normalized = normalizeCustomer(respData);
        if (isEditing) {
            const index = customers.findIndex((c) => c.id === customerId);
            if (index >= 0) {
                normalized.history = customers[index].history;
                customers[index] = normalized;
            }
        } else {
            customers.unshift(normalized);
        }
        activeCustomerId = normalized.id;

        renderCustomerList();
        popularSelectClientesOrcamento();
        selectCustomer(activeCustomerId);
        updateGlobalStats();
        closeCustomerModal();

        showToast(isEditing ? 'Cliente e veículo atualizados!' : 'Novo cliente cadastrado com sucesso!', 'success');
    } catch (error) {
        console.error(error);
        showToast(error.message || 'Não foi possível salvar o cliente.', 'error');
    }
}

// QUICK CHANGE DUE DATE MODAL (PREVISÃO DE PAGAMENTO)
function openChangeDueDateModal() {
    if (!activeCustomerId) {
        showToast('Selecione um cliente primeiro.', 'info');
        return;
    }
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    document.getElementById('due-date-customer-desc').innerText = `Defina a data combinada para recebimento de ${customer.name}.`;
    document.getElementById('input-quick-due-date').value = customer.dueDate || '';
    document.getElementById('input-quick-due-day').value = customer.dueDay || '';

    updateQuickDueDayShortcuts(customer.dueDay || '');

    document.getElementById('modal-change-due-date').classList.remove('hidden');
    setTimeout(() => document.getElementById('input-quick-due-date').focus(), 100);
}

function closeChangeDueDateModal() {
    document.getElementById('modal-change-due-date').classList.add('hidden');
}

function handleSaveDueDate(e) {
    e.preventDefault();
    if (!activeCustomerId) return;
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    const dueDateVal = document.getElementById('input-quick-due-date').value;
    const dueDayVal = document.getElementById('input-quick-due-day').value;

    const payload = {
        dataPagamento: dueDateVal ? dueDateVal : null,
        diaVencimento: dueDayVal ? parseInt(dueDayVal, 10) : null
    };

    fetch(`${API_URL}/api/clientes/${activeCustomerId}/vencimento`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                throw new Error('Falha ao atualizar previsão de pagamento.');
            }
            const updatedCliente = await response.json();
            customer.dueDate = updatedCliente.dataPagamento || null;
            customer.dueDay = updatedCliente.diaVencimento ? Number(updatedCliente.diaVencimento) : null;

            selectCustomer(activeCustomerId);
            updateGlobalStats();
            closeChangeDueDateModal();
            showToast('Previsão de pagamento atualizada com sucesso!', 'success');
        })
        .catch((error) => {
            console.error(error);
            showToast('Não foi possível salvar a previsão de pagamento.', 'error');
        });
}

function setUserRoleSelection(isAdmin) {
    const adminCheckbox = document.getElementById('input-user-admin');
    if (adminCheckbox) adminCheckbox.checked = Boolean(isAdmin);

    const cardOp = document.getElementById('role-card-operador');
    const checkOp = document.getElementById('role-check-operador');
    const cardAdm = document.getElementById('role-card-admin');
    const checkAdm = document.getElementById('role-check-admin');

    if (!cardOp || !cardAdm) return;

    if (isAdmin) {
        cardAdm.className = 'relative flex flex-col p-3 rounded-xl border-2 border-purple-600 bg-purple-50/70 cursor-pointer transition select-none shadow-xs ring-2 ring-purple-500/20';
        checkAdm.className = 'w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs';

        cardOp.className = 'relative flex flex-col p-3 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition select-none';
        checkOp.className = 'w-5 h-5 rounded-full border border-slate-300 text-transparent flex items-center justify-center text-xs';
    } else {
        cardOp.className = 'relative flex flex-col p-3 rounded-xl border-2 border-emerald-500 bg-emerald-50/60 cursor-pointer transition select-none shadow-xs ring-2 ring-emerald-500/20';
        checkOp.className = 'w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs';

        cardAdm.className = 'relative flex flex-col p-3 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition select-none';
        checkAdm.className = 'w-5 h-5 rounded-full border border-slate-300 text-transparent flex items-center justify-center text-xs';
    }
}

function openNewUserModal() {
    if (!currentUserIsAdmin) {
        showToast('Apenas o administrador pode criar usuários.', 'error');
        return;
    }
    document.getElementById('user-form').reset();
    setUserRoleSelection(false);
    document.getElementById('modal-user').classList.remove('hidden');
    setTimeout(() => document.getElementById('input-user-name').focus(), 100);
}

function closeUserModal() {
    document.getElementById('modal-user').classList.add('hidden');
}

function handleSaveUser(event) {
    event.preventDefault();

    const adminCheckbox = document.getElementById('input-user-admin');
    const payload = {
        nome: document.getElementById('input-user-name').value.trim(),
        usuario: document.getElementById('input-user-username').value.trim(),
        senha: document.getElementById('input-user-password').value,
        administrador: adminCheckbox ? adminCheckbox.checked : false
    };

    fetch(`${API_URL}/api/usuarios`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (response.status === 403) {
                throw new Error('Somente o administrador pode criar usuários.');
            }
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.message || 'Não foi possível criar o usuário.');
            }
            closeUserModal();
            const msg = payload.administrador ? 'Usuário administrador criado com sucesso.' : 'Usuário criado com sucesso.';
            showToast(msg, 'success');
            if (currentMainTab === 'usuarios') {
                loadUsersList();
            }
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message, 'error');
        });
}

// ==========================================
// NAVEGAÇÃO DE ABAS
// ==========================================
function switchMainTab(tab) {
    currentMainTab = tab;
    const tabs = [
        { id: 'orcamentos', btn: 'tab-btn-orcamentos', view: 'view-orcamentos', icon: 'fa-screwdriver-wrench' },
        { id: 'clientes', btn: 'tab-btn-clientes', view: 'view-clientes', icon: 'fa-car-side' },
        { id: 'funcionarios', btn: 'tab-btn-funcionarios', view: 'view-funcionarios', icon: 'fa-user-gear' },
        { id: 'financeiro', btn: 'tab-btn-financeiro', view: 'view-financeiro', icon: 'fa-cash-register' },
        { id: 'usuarios', btn: 'tab-btn-usuarios', view: 'view-usuarios', icon: 'fa-users-gear' }
    ];

    const activeClass = 'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 border-blue-600 text-blue-700 transition whitespace-nowrap';
    const inactiveClass = 'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 transition whitespace-nowrap';

    tabs.forEach((t) => {
        const btn = document.getElementById(t.btn);
        const view = document.getElementById(t.view);
        const isCurrent = tab === t.id;
        if (btn) {
            if (t.id === 'usuarios' && !currentUserIsAdmin) {
                btn.className = 'hidden';
            } else {
                btn.className = isCurrent ? activeClass : inactiveClass;
            }
            const icon = btn.querySelector('i');
            if (icon) icon.className = `fa-solid ${t.icon} ${isCurrent ? 'text-blue-600' : 'text-slate-400'}`;
        }
        if (view) {
            view.classList.toggle('hidden', !isCurrent);
            view.classList.toggle('flex', isCurrent);
        }
    });

    if (tab === 'orcamentos') {
        popularSelectClientesOrcamento();
        popularSelectFuncionariosOrcamento();
        loadOrcamentos();
    } else if (tab === 'clientes') {
        renderCustomerList(document.getElementById('search-input')?.value || '');
        if (activeCustomerId) {
            selectCustomer(activeCustomerId);
        }
    } else if (tab === 'funcionarios') {
        renderFuncionariosList();
        if (activeFuncionarioId) {
            selectFuncionario(activeFuncionarioId);
        }
    } else if (tab === 'financeiro') {
        renderFinanceiroDashboard();
    } else if (tab === 'usuarios') {
        loadUsersList();
    }
}

// ==========================================
// PAINEL FINANCEIRO DA OFICINA
// ==========================================
function renderFinanceiroDashboard() {
    const period = document.getElementById('fin-period-select')?.value || 'CURRENT_MONTH';
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    let prevYear = curYear;
    let prevMonth = curMonth - 1;
    if (prevMonth < 0) {
        prevMonth = 11;
        prevYear--;
    }

    const inSelectedPeriod = (dateStr) => {
        if (period === 'ALL') return true;
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return false;
        if (period === 'CURRENT_MONTH') {
            return d.getFullYear() === curYear && d.getMonth() === curMonth;
        }
        if (period === 'PREV_MONTH') {
            return d.getFullYear() === prevYear && d.getMonth() === prevMonth;
        }
        return true;
    };

    let totalServicos = 0;
    let countServicos = 0;
    let totalRecebido = 0;
    let countRecebido = 0;
    let totalAReceber = 0;
    let countClientesPendencia = 0;

    const methodTotals = {
        DINHEIRO: 0,
        PIX: 0,
        CREDITO: 0,
        DEBITO: 0
    };

    const clientesPendentes = [];
    const movimentacoes = [];

    customers.forEach((c) => {
        const bal = calculateBalance(c);
        if (bal > 0) {
            totalAReceber += bal;
            countClientesPendencia++;
            clientesPendentes.push({ customer: c, balance: bal });
        }

        (c.history || []).forEach((t) => {
            if (!inSelectedPeriod(t.date)) return;
            movimentacoes.push({ ...t, customerId: c.id, customerName: c.name, vehicle: c.vehicle, plate: c.plate });

            if (t.type === 'DEBT') {
                totalServicos += Number(t.amount || 0);
                countServicos++;
            } else if (t.type === 'PAYMENT') {
                const val = Number(t.amount || 0);
                totalRecebido += val;
                countRecebido++;
                const m = String(t.paymentMethod || 'DINHEIRO').toUpperCase();
                if (methodTotals[m] !== undefined) {
                    methodTotals[m] += val;
                } else {
                    methodTotals.DINHEIRO += val;
                }
            }
        });
    });

    const osConcluidas = orcamentosList.filter((o) => (o.status || '').toUpperCase() === 'CONCLUIDO');
    const totalOsConcluidas = osConcluidas.reduce((acc, o) => acc + Number(o.totalGeral || 0), 0);

    document.getElementById('fin-kpi-servicos').textContent = formatMoney(totalServicos);
    document.getElementById('fin-kpi-servicos-sub').textContent = `${countServicos} lançamento(s) no período`;
    document.getElementById('fin-kpi-recebido').textContent = formatMoney(totalRecebido);
    document.getElementById('fin-kpi-recebido-sub').textContent = `${countRecebido} recebimento(s)`;
    document.getElementById('fin-kpi-receber').textContent = formatMoney(totalAReceber);
    document.getElementById('fin-kpi-receber-sub').textContent = `${countClientesPendencia} cliente(s) com saldo`;
    document.getElementById('fin-kpi-os-concluidas').textContent = formatMoney(totalOsConcluidas);
    document.getElementById('fin-kpi-os-sub').textContent = `${osConcluidas.length} O.S. concluída(s) no total`;

    const methodsEl = document.getElementById('fin-payment-methods');
    if (methodsEl) {
        const cards = [
            { label: 'Dinheiro', val: methodTotals.DINHEIRO, icon: 'fa-money-bill-wave', cls: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
            { label: 'Pix', val: methodTotals.PIX, icon: 'fa-brands fa-pix', cls: 'text-teal-600 bg-teal-50 border-teal-200' },
            { label: 'Cartão de Crédito', val: methodTotals.CREDITO, icon: 'fa-regular fa-credit-card', cls: 'text-blue-600 bg-blue-50 border-blue-200' },
            { label: 'Cartão de Débito', val: methodTotals.DEBITO, icon: 'fa-solid fa-credit-card', cls: 'text-indigo-600 bg-indigo-50 border-indigo-200' }
        ];
        methodsEl.innerHTML = cards.map((card) => `
            <div class="p-3 rounded-xl border ${card.cls}">
                <span class="text-xs font-bold flex items-center gap-1.5">
                    <i class="${card.icon.includes('fa-') && !card.icon.startsWith('fa-brands') && !card.icon.startsWith('fa-regular') ? 'fa-solid ' + card.icon : card.icon}"></i>
                    ${card.label}
                </span>
                <strong class="text-lg font-black block mt-1 text-slate-900">${formatMoney(card.val)}</strong>
            </div>
        `).join('');
    }

    const osNaoPagasCard = document.getElementById('fin-os-nao-pagas-card');
    const osNaoPagasList = document.getElementById('fin-os-nao-pagas-list');
    const osNaoPagasCount = document.getElementById('fin-os-nao-pagas-count');
    const concluidasNaoPagas = orcamentosList.filter(
        (o) => (o.status || '').toUpperCase() === 'CONCLUIDO' && !o.pago
    );
    if (osNaoPagasCard && osNaoPagasList && osNaoPagasCount) {
        if (concluidasNaoPagas.length === 0) {
            osNaoPagasCard.classList.add('hidden');
        } else {
            osNaoPagasCard.classList.remove('hidden');
            osNaoPagasCount.textContent = `${concluidasNaoPagas.length} O.S.`;
            osNaoPagasList.innerHTML = concluidasNaoPagas.map((o) => {
                const numFmt = formatNumeroOrcamento(o.numero);
                const veiculo = [o.veiculo, o.placa].filter(Boolean).join(' • ') || 'Veículo não informado';
                return `
                    <div class="p-3.5 hover:bg-rose-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div class="min-w-0">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="text-xs font-black text-slate-900">O.S. Nº ${numFmt}</span>
                                <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">Concluída • Não Paga</span>
                            </div>
                            <p class="font-bold text-slate-800 text-sm truncate mt-0.5">${escapeHtml(o.clienteNome || 'Cliente')} — ${escapeHtml(veiculo)}</p>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <strong class="text-sm font-black text-rose-600">${formatMoney(Number(o.totalGeral || 0))}</strong>
                            <button type="button" onclick="abrirOrcamentoDoCliente(${o.id})"
                                class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition">
                                Abrir O.S.
                            </button>
                            <button type="button" onclick="darBaixaOsNoFinanceiro(${o.id})"
                                class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition">
                                Marcar Pago
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    // Repasse de Mão de Obra aos Colaboradores
    let totalColabPagar = 0;
    let totalColabPago = 0;
    const colabMap = new Map();

    orcamentosList.forEach((o) => {
        const statusUp = (o.status || '').toUpperCase();
        const isAprovadoOuConcluido = statusUp === 'APROVADO' || statusUp === 'CONCLUIDO';
        const valorMaoObra = Number(o.valorMaoDeObraFuncionario || 0);
        if (!o.funcionarioId || !isAprovadoOuConcluido || valorMaoObra <= 0) return;

        const isPago = Boolean(o.maoDeObraFuncionarioPaga);
        const refDate = isPago ? (o.dataPagamentoFuncionario || o.dataRegistro || o.dataEntrada) : (o.dataEntrada || o.dataRegistro);

        if (!isPago) {
            totalColabPagar += valorMaoObra;
        } else if (inSelectedPeriod(refDate)) {
            totalColabPago += valorMaoObra;
        } else {
            return;
        }

        const fId = String(o.funcionarioId);
        if (!colabMap.has(fId)) {
            const funcObj = funcionariosList.find((f) => String(f.id) === fId);
            colabMap.set(fId, {
                funcionarioId: fId,
                nome: funcObj?.nome || o.responsavel || 'Colaborador',
                especialidade: funcObj?.especialidade || 'Prestador de serviços',
                pix: funcObj?.pix || '',
                pendente: 0,
                pago: 0,
                osList: []
            });
        }
        const entry = colabMap.get(fId);
        if (isPago) {
            entry.pago += valorMaoObra;
        } else {
            entry.pendente += valorMaoObra;
        }
        entry.osList.push(o);
    });

    const colabPagarEl = document.getElementById('fin-kpi-colab-pagar');
    const colabPagoEl = document.getElementById('fin-kpi-colab-pago');
    const saldoLiquidoEl = document.getElementById('fin-kpi-saldo-liquido');
    if (colabPagarEl) colabPagarEl.textContent = formatMoney(totalColabPagar);
    if (colabPagoEl) colabPagoEl.textContent = formatMoney(totalColabPago);
    if (saldoLiquidoEl) saldoLiquidoEl.textContent = formatMoney(totalRecebido - totalColabPago);

    const colabListEl = document.getElementById('fin-colab-list');
    if (colabListEl) {
        const colabEntries = Array.from(colabMap.values()).sort((a, b) => b.pendente - a.pendente || b.pago - a.pago);
        if (colabEntries.length === 0) {
            colabListEl.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Nenhuma O.S. aprovada/concluída com mão de obra vinculada a colaborador no momento.</div>`;
        } else {
            colabListEl.innerHTML = colabEntries.map((entry) => {
                const pixEnc = encodeURIComponent(entry.pix || '');
                const nomeEnc = encodeURIComponent(entry.nome || '');
                const sortedOs = [...entry.osList].sort((a, b) => Number(Boolean(a.maoDeObraFuncionarioPaga)) - Number(Boolean(b.maoDeObraFuncionarioPaga)) || Number(b.numero || 0) - Number(a.numero || 0));
                const osRowsHtml = sortedOs.map((o) => {
                    const numFmt = formatNumeroOrcamento(o.numero);
                    const badge = getOrcamentoStatusBadge(o.status);
                    const veiculo = [o.veiculo, o.placa].filter(Boolean).join(' • ') || 'Veículo';
                    const valor = Number(o.valorMaoDeObraFuncionario || 0);
                    const paga = Boolean(o.maoDeObraFuncionarioPaga);
                    return `
                        <div class="px-3 py-2 rounded-xl border ${paga ? 'bg-slate-50/70 border-slate-200' : 'bg-amber-50/40 border-amber-200'} flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div class="min-w-0">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <span class="font-black text-slate-900">O.S. Nº ${numFmt}</span>
                                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}">${badge.label}</span>
                                    ${paga
                                        ? `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200"><i class="fa-solid fa-check mr-1"></i>Pago${o.dataPagamentoFuncionario ? ' em ' + formatDateBr(o.dataPagamentoFuncionario) : ''}</span>`
                                        : `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">A Pagar</span>`}
                                </div>
                                <p class="text-slate-600 truncate mt-0.5">${escapeHtml(o.clienteNome || 'Cliente')} — ${escapeHtml(veiculo)}</p>
                            </div>
                            <div class="flex items-center gap-2 shrink-0">
                                <strong class="text-sm font-black ${paga ? 'text-emerald-700' : 'text-indigo-800'}">${formatMoney(valor)}</strong>
                                <button type="button" onclick="abrirOrcamentoDoCliente(${o.id})"
                                    class="px-2 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-[11px] transition">
                                    Ver O.S.
                                </button>
                                ${!paga ? `
                                <button type="button" onclick="pagarMaoDeObraOs(${o.id})"
                                    class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition flex items-center gap-1">
                                    <i class="fa-solid fa-check"></i> Pagar
                                </button>` : ''}
                            </div>
                        </div>
                    `;
                }).join('');

                return `
                    <div class="p-4 sm:p-5 space-y-3">
                        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div class="min-w-0">
                                <div class="flex items-center gap-2 flex-wrap">
                                    <h4 class="font-extrabold text-slate-900 text-sm sm:text-base">${escapeHtml(entry.nome)}</h4>
                                    <span class="text-[11px] font-semibold text-slate-500">${escapeHtml(entry.especialidade)}</span>
                                </div>
                                <div class="flex items-center gap-2 flex-wrap mt-1 text-xs">
                                    <span class="text-slate-500 font-semibold">PIX: <strong class="text-emerald-700">${escapeHtml(entry.pix || 'Não cadastrado')}</strong></span>
                                    ${entry.pix ? `
                                    <button type="button" onclick="copiarTextoRapido(decodeURIComponent('${pixEnc}'), 'Chave PIX de ' + decodeURIComponent('${nomeEnc}'))"
                                        class="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] border border-emerald-200 transition">
                                        <i class="fa-regular fa-copy"></i> Copiar PIX
                                    </button>` : ''}
                                </div>
                            </div>
                            <div class="flex flex-wrap items-center gap-2 shrink-0">
                                <div class="text-right px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200">
                                    <span class="text-[10px] font-bold uppercase text-amber-700 block">A Pagar</span>
                                    <strong class="text-xs sm:text-sm font-black text-amber-800">${formatMoney(entry.pendente)}</strong>
                                </div>
                                <div class="text-right px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200">
                                    <span class="text-[10px] font-bold uppercase text-emerald-700 block">Pago (Período)</span>
                                    <strong class="text-xs sm:text-sm font-black text-emerald-800">${formatMoney(entry.pago)}</strong>
                                </div>
                                ${entry.pendente > 0 ? `
                                <button type="button" onclick="pagarPendentesColaborador('${entry.funcionarioId}', decodeURIComponent('${nomeEnc}'))"
                                    class="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition shadow-sm flex items-center gap-1.5">
                                    <i class="fa-solid fa-money-bill-transfer"></i> Quitar Pendentes
                                </button>` : ''}
                            </div>
                        </div>
                        <div class="space-y-1.5">
                            ${osRowsHtml}
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    const pendingEl = document.getElementById('fin-pending-list');
    const pendingCountEl = document.getElementById('fin-pending-count');
    if (pendingCountEl) pendingCountEl.textContent = `${clientesPendentes.length} cliente(s)`;

    if (pendingEl) {
        if (clientesPendentes.length === 0) {
            pendingEl.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Nenhum valor pendente a receber!</div>`;
        } else {
            clientesPendentes.sort((a, b) => b.balance - a.balance);
            pendingEl.innerHTML = clientesPendentes.map(({ customer, balance }) => {
                const veiculo = [customer.vehicle, customer.plate].filter(Boolean).join(' • ');
                return `
                    <div class="p-3.5 hover:bg-slate-50 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <p class="font-bold text-slate-900 text-sm truncate">${escapeHtml(customer.name)}</p>
                            <p class="text-xs text-slate-500 truncate">${escapeHtml(veiculo || customer.phone)}</p>
                        </div>
                        <div class="flex items-center gap-2 shrink-0">
                            <strong class="text-sm font-black text-rose-600">${formatMoney(balance)}</strong>
                            <button type="button" onclick="irParaCliente('${customer.id}')"
                                class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs transition">
                                Abrir
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
        }
    }

    const movEl = document.getElementById('fin-mov-list');
    const movCountEl = document.getElementById('fin-mov-count');
    movimentacoes.sort((a, b) => new Date(b.date) - new Date(a.date));
    if (movCountEl) movCountEl.textContent = `${movimentacoes.length} registro(s)`;

    if (movEl) {
        if (movimentacoes.length === 0) {
            movEl.innerHTML = `<div class="p-8 text-center text-slate-400 text-xs">Nenhuma movimentação encontrada neste período.</div>`;
        } else {
            movEl.innerHTML = movimentacoes.slice(0, 50).map((m) => {
                const isDebt = m.type === 'DEBT';
                return `
                    <div class="p-3.5 hover:bg-slate-50 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <p class="font-bold text-slate-900 text-xs truncate">${escapeHtml(m.customerName)} — ${escapeHtml(m.description)}</p>
                            <span class="text-[11px] text-slate-400">${formatDate(m.date)}${!isDebt && m.paymentMethod ? ' • ' + getPaymentMethodName(m.paymentMethod) : ''}</span>
                        </div>
                        <strong class="text-sm font-black shrink-0 ${isDebt ? 'text-blue-700' : 'text-emerald-600'}">
                            ${isDebt ? '+' : '-'} ${formatMoney(m.amount)}
                        </strong>
                    </div>
                `;
            }).join('');
        }
    }
}

function irParaCliente(customerId) {
    switchMainTab('clientes');
    setTimeout(() => selectCustomer(customerId), 40);
}

function copiarTextoRapido(texto, label) {
    if (!texto) return;
    const textarea = document.createElement('textarea');
    textarea.value = texto;
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showToast(`${label} copiado(a)!`, 'success');
    } catch (err) {
        showToast('Não foi possível copiar para a área de transferência.', 'error');
    }
    document.body.removeChild(textarea);
}

async function pagarMaoDeObraOs(orcamentoId) {
    const orc = orcamentosList.find((o) => String(o.id) === String(orcamentoId));
    const numFmt = orc ? formatNumeroOrcamento(orc.numero) : orcamentoId;
    const valorFmt = orc ? formatMoney(Number(orc.valorMaoDeObraFuncionario || 0)) : '';
    const respNome = orc?.responsavel || 'colaborador';
    if (!confirm(`Confirmar o pagamento da mão de obra (${valorFmt}) referente à O.S. Nº ${numFmt} para ${respNome}?`)) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/orcamentos/${orcamentoId}/pagar-funcionario`, {
            method: 'POST',
            credentials: 'same-origin'
        });
        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Erro ao registrar pagamento ao colaborador.');
        }

        showToast(`Mão de obra da O.S. Nº ${numFmt} marcada como paga para ${respNome}!`, 'success');
        await loadOrcamentos();
        if (currentTab === 'financeiro') {
            renderFinanceiroDashboard();
        } else if (currentTab === 'funcionarios' && activeFuncionarioId) {
            selectFuncionario(activeFuncionarioId);
        }
    } catch (err) {
        showToast(err.message || 'Não foi possível registrar o pagamento da mão de obra.', 'error');
    }
}

async function pagarPendentesColaborador(funcionarioId, nomeColab) {
    if (!confirm(`Confirmar a quitação de todas as mãos de obra pendentes de ${nomeColab || 'este colaborador'}?`)) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/funcionarios/${funcionarioId}/pagar-pendentes`, {
            method: 'POST',
            credentials: 'same-origin'
        });
        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Erro ao quitar repasses pendentes.');
        }

        showToast(`${respData.quantidadePaga || ''} repasse(s) quitado(s) (${formatMoney(Number(respData.totalPago || 0))}) para ${nomeColab || 'colaborador'}!`, 'success');
        await loadOrcamentos();
        if (currentTab === 'financeiro') {
            renderFinanceiroDashboard();
        } else if (currentTab === 'funcionarios' && activeFuncionarioId) {
            selectFuncionario(activeFuncionarioId);
        }
    } catch (err) {
        showToast(err.message || 'Não foi possível quitar os repasses pendentes.', 'error');
    }
}

// ==========================================
// GERENCIAMENTO DE USUÁRIOS
// ==========================================
async function loadUsersList() {
    const label = document.getElementById('users-count-label');
    if (label) label.textContent = 'Carregando usuários...';

    try {
        const response = await fetch(`${API_URL}/api/usuarios`, { credentials: 'same-origin' });
        if (response.status === 403) {
            showToast('Apenas administradores têm permissão para gerenciar usuários.', 'error');
            if (label) label.textContent = 'Acesso restrito a administradores';
            return;
        }
        if (!response.ok) {
            throw new Error('Falha ao carregar lista de usuários');
        }
        systemUsersList = await response.json();
        currentUserIsAdmin = true;
        renderUsersTable(systemUsersList);
    } catch (err) {
        console.error(err);
        showToast('Erro ao carregar usuários do sistema.', 'error');
        if (label) label.textContent = 'Erro ao carregar';
    }
}

function renderUsersTable(users) {
    const tbody = document.getElementById('users-table-body');
    const mobileList = document.getElementById('users-mobile-list');
    const emptyState = document.getElementById('users-empty-state');
    const countLabel = document.getElementById('users-count-label');

    const totalUsers = systemUsersList.length;
    const totalAdmins = systemUsersList.filter((u) => u.administrador).length;
    const totalOps = totalUsers - totalAdmins;

    const statTotal = document.getElementById('stat-total-usuarios');
    const statAdmins = document.getElementById('stat-total-admins');
    const statOps = document.getElementById('stat-total-operadores');

    if (statTotal) statTotal.textContent = totalUsers;
    if (statAdmins) statAdmins.textContent = totalAdmins;
    if (statOps) statOps.textContent = totalOps;
    if (countLabel) countLabel.textContent = `${users.length} usuário(s) exibido(s)`;

    if (tbody) tbody.innerHTML = '';
    if (mobileList) mobileList.innerHTML = '';

    if (!users || users.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    users.forEach((u) => {
        const dataFormatada = u.dataRegistro
            ? new Date(u.dataRegistro).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            : '---';

        const perfilBadge = u.administrador
            ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-700">
                 <i class="fa-solid fa-shield text-[10px]"></i> Administrador
               </span>`
            : `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                 <i class="fa-solid fa-user text-[10px]"></i> Operador
               </span>`;

        const statusBadge = u.ativo !== false
            ? `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700">
                 <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Ativo
               </span>`
            : `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700">
                 <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span> Inativo
               </span>`;

        const initial = (u.nome || u.usuario || 'U').charAt(0).toUpperCase();

        if (tbody) {
            const tr = document.createElement('tr');
            tr.className = 'hover:bg-slate-50/70 transition border-b border-slate-100 last:border-b-0';
            tr.innerHTML = `
                <td class="px-5 py-4">
                    <div class="flex items-center gap-3">
                        <div class="w-9 h-9 rounded-full ${u.administrador ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'} font-bold flex items-center justify-center text-sm shadow-2xs">
                            ${initial}
                        </div>
                        <div>
                            <span class="font-bold text-slate-900 block leading-tight">${escapeHtml(u.nome || 'Sem nome')}</span>
                        </div>
                    </div>
                </td>
                <td class="px-5 py-4">
                    <span class="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded-md">@${escapeHtml(u.usuario)}</span>
                </td>
                <td class="px-5 py-4">${perfilBadge}</td>
                <td class="px-5 py-4">${statusBadge}</td>
                <td class="px-5 py-4 text-xs text-slate-500">${dataFormatada}</td>
                <td class="px-5 py-4 text-right">
                    <div class="flex items-center justify-end gap-1">
                        <button onclick="openEditUserModal(${u.id})" class="p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition" title="Editar Usuário">
                            <i class="fa-solid fa-user-pen text-sm"></i>
                        </button>
                        <button onclick="handleDeleteUser(${u.id}, '${escapeHtml(u.nome || '')}', '${escapeHtml(u.usuario)}')" class="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition" title="Excluir Usuário">
                            <i class="fa-solid fa-trash-can text-sm"></i>
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        }

        if (mobileList) {
            const card = document.createElement('div');
            card.className = 'p-3.5 hover:bg-slate-50 transition flex flex-col gap-2.5';
            card.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2.5">
                        <div class="w-10 h-10 rounded-xl ${u.administrador ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'} font-bold flex items-center justify-center text-sm shadow-2xs shrink-0">
                            ${initial}
                        </div>
                        <div>
                            <span class="font-bold text-slate-900 block leading-tight text-sm">${escapeHtml(u.nome || 'Sem nome')}</span>
                            <span class="font-mono text-xs text-slate-500">@${escapeHtml(u.usuario)}</span>
                        </div>
                    </div>
                    <div>${perfilBadge}</div>
                </div>
                <div class="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div class="flex items-center gap-2">${statusBadge}</div>
                    <div class="flex items-center gap-2">
                        <button onclick="openEditUserModal(${u.id})" class="px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 active:scale-95 rounded-xl transition flex items-center gap-1.5 border border-emerald-200">
                            <i class="fa-solid fa-user-pen"></i> Editar
                        </button>
                        <button onclick="handleDeleteUser(${u.id}, '${escapeHtml(u.nome || '')}', '${escapeHtml(u.usuario)}')" class="px-3 py-1.5 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 active:scale-95 rounded-xl transition flex items-center gap-1.5 border border-rose-200">
                            <i class="fa-solid fa-trash-can"></i> Excluir
                        </button>
                    </div>
                </div>
            `;
            mobileList.appendChild(card);
        }
    });
}

function filterUsersTable() {
    const term = (document.getElementById('search-users-input')?.value || '').toLowerCase().trim();
    if (!term) {
        renderUsersTable(systemUsersList);
        return;
    }
    const filtered = systemUsersList.filter((u) =>
        (u.nome && u.nome.toLowerCase().includes(term)) ||
        (u.usuario && u.usuario.toLowerCase().includes(term))
    );
    renderUsersTable(filtered);
}

function setEditUserRoleSelection(isAdmin) {
    const adminCheckbox = document.getElementById('edit-user-admin');
    if (adminCheckbox) adminCheckbox.checked = Boolean(isAdmin);

    const cardOp = document.getElementById('edit-role-card-operador');
    const checkOp = document.getElementById('edit-role-check-operador');
    const cardAdm = document.getElementById('edit-role-card-admin');
    const checkAdm = document.getElementById('edit-role-check-admin');

    if (!cardOp || !cardAdm) return;

    if (isAdmin) {
        cardAdm.className = 'relative flex flex-col p-3 rounded-xl border-2 border-purple-600 bg-purple-50/70 cursor-pointer transition select-none shadow-xs ring-2 ring-purple-500/20';
        checkAdm.className = 'w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center text-xs';

        cardOp.className = 'relative flex flex-col p-3 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition select-none';
        checkOp.className = 'w-5 h-5 rounded-full border border-slate-300 text-transparent flex items-center justify-center text-xs';
    } else {
        cardOp.className = 'relative flex flex-col p-3 rounded-xl border-2 border-emerald-500 bg-emerald-50/60 cursor-pointer transition select-none shadow-xs ring-2 ring-emerald-500/20';
        checkOp.className = 'w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs';

        cardAdm.className = 'relative flex flex-col p-3 rounded-xl border-2 border-slate-200 bg-white hover:border-slate-300 cursor-pointer transition select-none';
        checkAdm.className = 'w-5 h-5 rounded-full border border-slate-300 text-transparent flex items-center justify-center text-xs';
    }
}

function openEditUserModal(userId) {
    const user = systemUsersList.find((u) => Number(u.id) === Number(userId));
    if (!user) {
        showToast('Usuário não encontrado na lista.', 'error');
        return;
    }

    document.getElementById('edit-user-id').value = user.id;
    document.getElementById('edit-user-name').value = user.nome || '';
    document.getElementById('edit-user-username').value = user.usuario || '';
    document.getElementById('edit-user-password').value = '';
    setEditUserRoleSelection(Boolean(user.administrador));
    document.getElementById('edit-user-active').checked = user.ativo !== false;

    document.getElementById('modal-edit-user').classList.remove('hidden');
    setTimeout(() => document.getElementById('edit-user-name').focus(), 100);
}

function closeEditUserModal() {
    document.getElementById('modal-edit-user').classList.add('hidden');
}

function handleUpdateUser(event) {
    event.preventDefault();

    const id = document.getElementById('edit-user-id').value;
    const payload = {
        nome: document.getElementById('edit-user-name').value.trim(),
        usuario: document.getElementById('edit-user-username').value.trim(),
        administrador: document.getElementById('edit-user-admin').checked,
        ativo: document.getElementById('edit-user-active').checked
    };

    const newPassword = document.getElementById('edit-user-password').value;
    if (newPassword && newPassword.trim().length > 0) {
        payload.senha = newPassword.trim();
    }

    fetch(`${API_URL}/api/usuarios/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Não foi possível atualizar o usuário.');
            }
            closeEditUserModal();
            showToast('Usuário atualizado com sucesso!', 'success');
            loadUsersList();
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message, 'error');
        });
}

function handleDeleteUser(id, nome, login) {
    const confirmName = nome ? `"${nome}" (@${login})` : `@${login}`;
    if (!confirm(`Tem certeza que deseja excluir o usuário ${confirmName}?\nEsta ação removerá o acesso permanentemente.`)) {
        return;
    }

    fetch(`${API_URL}/api/usuarios/${id}`, {
        method: 'DELETE'
    })
        .then(async (response) => {
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Não foi possível excluir o usuário.');
            }
            showToast(`Usuário @${login} excluído com sucesso.`, 'success');
            loadUsersList();
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message, 'error');
        });
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// PIX CONFIGURATION MODAL (ADMIN ONLY)
function openPixConfigModal() {
    if (!currentUserIsAdmin) {
        showToast('Apenas o administrador pode configurar a chave PIX.', 'error');
        return;
    }
    document.getElementById('input-pix-key').value = storeConfig.chavePix || '';
    document.getElementById('input-pix-beneficiary').value = storeConfig.beneficiarioPix || '';
    document.getElementById('input-pix-store-name').value = storeConfig.nomeLoja || 'SIM CAR RISCOS E MOSSAS';
    document.getElementById('modal-pix-config').classList.remove('hidden');
    setTimeout(() => document.getElementById('input-pix-key').focus(), 100);
}

function closePixConfigModal() {
    document.getElementById('modal-pix-config').classList.add('hidden');
}

function handleSavePixConfig(e) {
    e.preventDefault();
    if (!currentUserIsAdmin) {
        showToast('Apenas o administrador pode configurar a chave PIX.', 'error');
        return;
    }

    const chavePix = document.getElementById('input-pix-key').value.trim();
    const beneficiarioPix = document.getElementById('input-pix-beneficiary').value.trim();
    const nomeLoja = document.getElementById('input-pix-store-name').value.trim();

    const payload = {
        chavePix: chavePix,
        beneficiarioPix: beneficiarioPix,
        nomeLoja: nomeLoja || 'SIM CAR RISCOS E MOSSAS'
    };

    fetch(`${API_URL}/api/configuracoes/pix`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (response.status === 403) {
                throw new Error('Apenas o administrador tem permissão para alterar a chave PIX.');
            }
            if (!response.ok) {
                throw new Error('Falha ao salvar a chave PIX.');
            }
            storeConfig = await response.json();
            closePixConfigModal();
            showToast('Chave PIX atualizada com sucesso!', 'success');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Erro ao salvar chave PIX.', 'error');
        });
}

// ==========================================
// CÁLCULO E RENDERIZAÇÃO DO RESUMO MENSAL
// ==========================================
function getMonthNamePt(monthIndex) {
    const monthNames = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    return monthNames[monthIndex] || '';
}

function calculateMonthlyBreakdown(customer) {
    if (!customer || !customer.history || customer.history.length === 0) {
        return {
            months: [],
            totalDebitoPendente: 0,
            totalDebitoAnterior: 0,
            totalDebitoAtual: 0,
            currentMonthKey: ''
        };
    }

    const now = new Date();
    const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const sorted = [...customer.history].sort((a, b) => new Date(a.date) - new Date(b.date));
    const monthMap = new Map();
    let totalPagamentos = 0;

    sorted.forEach((trans) => {
        const d = new Date(trans.date);
        const y = isNaN(d.getFullYear()) ? now.getFullYear() : d.getFullYear();
        const m = isNaN(d.getMonth()) ? now.getMonth() : d.getMonth();
        const key = `${y}-${String(m + 1).padStart(2, '0')}`;
        const label = `${getMonthNamePt(m)}/${y}`;

        if (!monthMap.has(key)) {
            monthMap.set(key, {
                key,
                year: y,
                monthIndex: m,
                label,
                servicos: 0,
                pagamentosRegistrados: 0,
                transacoes: []
            });
        }

        const mData = monthMap.get(key);
        mData.transacoes.push(trans);

        if (trans.type === 'DEBT') {
            mData.servicos += Number(trans.amount || 0);
        } else if (trans.type === 'PAYMENT') {
            const val = Number(trans.amount || 0);
            mData.pagamentosRegistrados += val;
            totalPagamentos += val;
        }
    });

    const months = Array.from(monthMap.values()).sort((a, b) => a.key.localeCompare(b.key));
    let remainingPayments = totalPagamentos;

    months.forEach((m) => {
        const servicos = m.servicos;
        if (servicos <= 0) {
            m.valorAbatido = 0;
            m.saldoPendente = 0;
            m.status = 'QUITADO';
            return;
        }

        const abated = Math.min(servicos, remainingPayments);
        m.valorAbatido = abated;
        m.saldoPendente = Math.max(0, servicos - abated);
        remainingPayments = Math.max(0, remainingPayments - abated);

        if (m.saldoPendente <= 0.009) {
            m.saldoPendente = 0;
            m.status = 'QUITADO';
        } else if (m.valorAbatido > 0) {
            m.status = 'PARCIAL';
        } else {
            m.status = 'PENDENTE';
        }
    });

    let totalDebitoPendente = 0;
    let totalDebitoAnterior = 0;
    let totalDebitoAtual = 0;

    months.forEach((m) => {
        if (m.saldoPendente > 0) {
            totalDebitoPendente += m.saldoPendente;
            if (m.key === currentMonthKey) {
                totalDebitoAtual += m.saldoPendente;
            } else {
                totalDebitoAnterior += m.saldoPendente;
            }
        }
    });

    return {
        months,
        totalDebitoPendente,
        totalDebitoAnterior,
        totalDebitoAtual,
        currentMonthKey
    };
}

function renderMonthlyBreakdown(customer) {
    const listEl = document.getElementById('monthly-breakdown-list');
    const countEl = document.getElementById('monthly-breakdown-count');
    if (!listEl) return;

    listEl.innerHTML = '';

    const breakdown = calculateMonthlyBreakdown(customer);
    const months = breakdown.months || [];

    const pendingMonthsCount = months.filter((m) => m.saldoPendente > 0).length;
    if (countEl) {
        if (pendingMonthsCount === 0) {
            countEl.innerText = months.length > 0 ? 'Tudo quitado' : '0 meses';
            countEl.className = 'text-[11px] font-bold text-emerald-600';
        } else {
            countEl.innerText = `${pendingMonthsCount} mês(es) em aberto`;
            countEl.className = 'text-[11px] font-bold text-rose-600';
        }
    }

    if (months.length === 0) {
        listEl.innerHTML = `
            <div class="p-4 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                Nenhum serviço ou pagamento registrado ainda.
            </div>
        `;
        return;
    }

    const displayMonths = [...months].reverse();

    displayMonths.forEach((m) => {
        const item = document.createElement('div');
        const isCurrentMonth = m.key === breakdown.currentMonthKey;

        if (m.status === 'QUITADO') {
            item.className = 'p-3 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2';
            item.innerHTML = `
                <div>
                    <div class="flex items-center gap-2">
                        <span class="font-extrabold text-xs text-slate-800">${m.label} ${isCurrentMonth ? '<span class="text-[10px] font-semibold text-indigo-600">(Mês Atual)</span>' : ''}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-100 text-emerald-800">
                            <i class="fa-solid fa-check text-[9px]"></i> Quitado
                        </span>
                    </div>
                    <span class="text-[11px] text-slate-500 mt-0.5 block">
                        Serviços: <strong>${formatMoney(m.servicos)}</strong> • Recebido: <strong class="text-emerald-700">${formatMoney(m.valorAbatido)}</strong>
                    </span>
                </div>
                <div class="sm:text-right">
                    <span class="text-xs font-bold text-emerald-600">R$ 0,00 pendente</span>
                </div>
            `;
        } else if (m.status === 'PARCIAL') {
            const percentPaid = m.servicos > 0 ? Math.round((m.valorAbatido / m.servicos) * 100) : 0;
            item.className = 'p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/40 flex flex-col gap-2.5 shadow-2xs';
            item.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-extrabold text-xs text-amber-950">${m.label} ${isCurrentMonth ? '<span class="text-[10px] font-bold text-indigo-700">(Mês Atual)</span>' : ''}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded-md font-extrabold bg-amber-200 text-amber-900 flex items-center gap-1">
                            <i class="fa-solid fa-clock-rotate-left text-[9px]"></i> Pago Parcial (${percentPaid}%)
                        </span>
                    </div>
                    <div class="text-right">
                        <span class="text-xs font-black text-rose-600">A receber: ${formatMoney(m.saldoPendente)}</span>
                    </div>
                </div>

                <div class="w-full bg-amber-100 rounded-full h-1.5 overflow-hidden">
                    <div class="bg-emerald-500 h-1.5 rounded-full" style="width: ${percentPaid}%"></div>
                </div>

                <div class="grid grid-cols-3 gap-2 text-[11px] bg-white/90 p-2 rounded-lg border border-amber-200 text-center sm:text-left">
                    <div>
                        <span class="text-slate-400 block text-[10px] uppercase font-bold">Total Serviços</span>
                        <strong class="text-slate-800">${formatMoney(m.servicos)}</strong>
                    </div>
                    <div>
                        <span class="text-emerald-700 block text-[10px] uppercase font-bold">Recebido</span>
                        <strong class="text-emerald-600 font-extrabold">${formatMoney(m.valorAbatido)}</strong>
                    </div>
                    <div>
                        <span class="text-rose-700 block text-[10px] uppercase font-bold">Resta Receber</span>
                        <strong class="text-rose-600 font-black">${formatMoney(m.saldoPendente)}</strong>
                    </div>
                </div>
            `;
        } else {
            item.className = 'p-3.5 rounded-xl border-2 border-rose-200 bg-rose-50/40 flex flex-col gap-2 shadow-2xs';
            item.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-extrabold text-xs text-rose-950">${m.label} ${isCurrentMonth ? '<span class="text-[10px] font-bold text-indigo-700">(Mês Atual)</span>' : ''}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded-md font-extrabold bg-rose-100 text-rose-800 flex items-center gap-1">
                            <i class="fa-solid fa-clock text-[9px]"></i> A Receber
                        </span>
                    </div>
                    <div class="text-right">
                        <span class="text-xs font-black text-rose-600">${formatMoney(m.saldoPendente)}</span>
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 text-[11px] bg-white/90 p-2 rounded-lg border border-rose-200 text-center sm:text-left">
                    <div>
                        <span class="text-slate-400 block text-[10px] uppercase font-bold">Total Serviços</span>
                        <strong class="text-slate-800">${formatMoney(m.servicos)}</strong>
                    </div>
                    <div>
                        <span class="text-slate-400 block text-[10px] uppercase font-bold">Recebido</span>
                        <span class="text-slate-400 font-medium">R$ 0,00</span>
                    </div>
                    <div>
                        <span class="text-rose-700 block text-[10px] uppercase font-bold">Resta Receber</span>
                        <strong class="text-rose-600 font-black">${formatMoney(m.saldoPendente)}</strong>
                    </div>
                </div>
            `;
        }

        listEl.appendChild(item);
    });
}

// WHATSAPP STATEMENT GENERATOR
function sendWhatsAppStatement() {
    if (!activeCustomerId) return;
    const customer = customers.find((c) => c.id === activeCustomerId);
    if (!customer) return;

    const balance = calculateBalance(customer);
    const history = customer.history || [];

    const storeName = (storeConfig && storeConfig.nomeLoja && storeConfig.nomeLoja.trim())
        ? storeConfig.nomeLoja.trim()
        : 'SIM CAR RISCOS E MOSSAS';

    let msg = `Olá, *${customer.name}*! 👋\n`;
    msg += `Aqui está o resumo dos seus serviços e pagamentos na *${storeName}*:\n\n`;

    if (customer.vehicle || customer.plate) {
        const veiculoDetalhes = [customer.vehicle, customer.plate ? `Placa: ${customer.plate}` : ''].filter(Boolean).join(' | ');
        msg += `🚗 *Veículo:* ${veiculoDetalhes}\n\n`;
    }

    if (history.length > 0) {
        msg += `📋 *Últimos Lançamentos:*\n`;
        const recent = [...history].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 6);

        recent.forEach((t) => {
            const dt = new Date(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            if (t.type === 'DEBT') {
                msg += `• ${dt} - ${t.description || 'Serviço'}: *+${formatMoney(t.amount)}*\n`;
            } else {
                const methodLabel = t.paymentMethod ? ` (${getPaymentMethodName(t.paymentMethod)})` : '';
                msg += `• ${dt} - ${t.description || 'Pagamento'}${methodLabel}: *-${formatMoney(t.amount)}*\n`;
            }
        });
        msg += `\n`;
    }

    if (balance > 0) {
        msg += `💰 *VALOR PENDENTE:* *${formatMoney(balance)}*\n`;
        const dueInfo = getDueDateInfo(customer, balance);
        if (dueInfo.hasDueDate) {
            msg += `📅 *Previsão de Pagamento:* ${dueInfo.dateLabel}\n`;
        }
        msg += `\nO pagamento pode ser feito via PIX, Cartão ou diretamente na oficina.\n`;

        if (storeConfig && storeConfig.chavePix && storeConfig.chavePix.trim()) {
            let pixLine = `🔑 *Chave PIX:* ${storeConfig.chavePix.trim()}`;
            if (storeConfig.beneficiarioPix && storeConfig.beneficiarioPix.trim()) {
                pixLine += ` (${storeConfig.beneficiarioPix.trim()})`;
            }
            msg += `${pixLine}\n\n`;
        } else {
            msg += `\n`;
        }

        msg += `Qualquer dúvida estamos à disposição! Obrigado pela preferência. 🙏`;
    } else {
        msg += `✅ *Seus serviços estão totalmente QUITADOS!* Muito obrigado pela confiança! 🎉`;
    }

    const cleanPhone = customer.phone.replace(/\D/g, '');
    const formattedPhone = cleanPhone.length <= 11 ? '55' + cleanPhone : cleanPhone;

    pendingWhatsAppUrl = `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(msg)}`;

    document.getElementById('wa-preview-name').innerText = customer.name;
    document.getElementById('wa-preview-text').innerText = msg;

    document.getElementById('modal-whatsapp').classList.remove('hidden');
}

function closeWhatsAppModal() {
    document.getElementById('modal-whatsapp').classList.add('hidden');
}

function confirmSendWhatsApp() {
    if (pendingWhatsAppUrl) {
        window.open(pendingWhatsAppUrl, '_blank');
        closeWhatsAppModal();
        showToast('Redirecionando para o WhatsApp...', 'success');
    }
}

function copyWhatsAppText() {
    const text = document.getElementById('wa-preview-text').innerText;

    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showToast('Texto copiado para a área de transferência!', 'info');
    } catch (err) {
        showToast('Não foi possível copiar o texto.', 'error');
    }
    document.body.removeChild(textarea);
}

// TOAST NOTIFICATIONS
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');

    let bgColor = 'bg-slate-800 text-white';
    let icon = 'fa-circle-info';

    if (type === 'success') {
        bgColor = 'bg-emerald-600 text-white';
        icon = 'fa-circle-check';
    } else if (type === 'warning') {
        bgColor = 'bg-amber-600 text-white';
        icon = 'fa-triangle-exclamation';
    } else if (type === 'error') {
        bgColor = 'bg-red-700 text-white';
        icon = 'fa-triangle-exclamation';
    }

    toast.className = `${bgColor} px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm font-semibold transform transition-all duration-300 translate-y-5 opacity-0 pointer-events-auto`;
    toast.innerHTML = `<i class="fa-solid ${icon} text-base"></i> <span>${escapeHtml(message)}</span>`;

    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.remove('translate-y-5', 'opacity-0');
    }, 10);

    setTimeout(() => {
        toast.classList.add('translate-y-5', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3200);
}

// ==========================================
// MÓDULO DE FUNCIONÁRIOS / PRESTADORES DE SERVIÇO
// ==========================================
async function fetchFuncionariosData() {
    try {
        const response = await fetch(`${API_URL}/api/funcionarios`, { credentials: 'same-origin' });
        if (response.status === 401) {
            window.location.replace('login.html');
            return;
        }
        if (!response.ok) {
            throw new Error('Falha ao carregar funcionários.');
        }
        const data = await response.json();
        funcionariosList = Array.isArray(data) ? data : [];
        popularSelectFuncionariosOrcamento();
        renderFuncionariosList();

        if (activeFuncionarioId && funcionariosList.some((f) => String(f.id) === String(activeFuncionarioId))) {
            selectFuncionario(activeFuncionarioId);
        } else if (funcionariosList.length > 0 && !activeFuncionarioId) {
            selectFuncionario(funcionariosList[0].id);
        } else if (funcionariosList.length === 0) {
            activeFuncionarioId = null;
            document.getElementById('func-detail-card')?.classList.add('hidden');
            document.getElementById('func-detail-card')?.classList.remove('flex');
            document.getElementById('func-empty-state')?.classList.remove('hidden');
        }
    } catch (err) {
        console.error(err);
        showToast('Erro ao carregar funcionários.', 'error');
    }
}

function renderFuncionariosList() {
    const listEl = document.getElementById('funcionario-list');
    const countEl = document.getElementById('func-list-count');
    const statTotal = document.getElementById('func-stat-total');
    const statAtivos = document.getElementById('func-stat-ativos');

    if (statTotal) statTotal.textContent = funcionariosList.length;
    if (statAtivos) statAtivos.textContent = funcionariosList.filter((f) => f.ativo !== false).length;

    if (!listEl) return;

    const query = (document.getElementById('func-search-input')?.value || '').trim().toLowerCase();
    const filtrados = funcionariosList.filter((f) => {
        if (!query) return true;
        return (
            (f.nome || '').toLowerCase().includes(query) ||
            (f.cpf || '').toLowerCase().includes(query) ||
            (f.telefone || '').toLowerCase().includes(query) ||
            (f.pix || '').toLowerCase().includes(query) ||
            (f.especialidade || '').toLowerCase().includes(query)
        );
    });

    if (countEl) countEl.textContent = `${filtrados.length} de ${funcionariosList.length}`;

    if (filtrados.length === 0) {
        listEl.innerHTML = `
            <div class="p-6 text-center text-slate-400 text-xs">
                Nenhum funcionário encontrado.
            </div>
        `;
        return;
    }

    listEl.innerHTML = filtrados.map((f) => {
        const isSelected = String(f.id) === String(activeFuncionarioId);
        const initials = (f.nome || 'FN').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'FN';
        const osCount = orcamentosList.filter((o) => o.funcionarioId && String(o.funcionarioId) === String(f.id)).length;
        const ativo = f.ativo !== false;

        return `
            <div onclick="selectFuncionario(${f.id})"
                class="p-3.5 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between gap-2 border-l-4 ${
                    isSelected ? 'bg-indigo-50/70 border-indigo-600' : 'border-transparent'
                }">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="w-9 h-9 rounded-xl ${ativo ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-500'} font-bold text-xs flex items-center justify-center shrink-0">
                        ${initials}
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-1.5">
                            <h4 class="font-bold text-slate-900 text-sm leading-tight truncate">${escapeHtml(f.nome)}</h4>
                            ${!ativo ? '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">Inativo</span>' : ''}
                        </div>
                        <span class="text-[11px] text-slate-400 font-medium block truncate">${escapeHtml(f.telefone || '')}${f.especialidade ? ' • ' + escapeHtml(f.especialidade) : ''}</span>
                        ${f.pix ? `<span class="text-[10px] text-emerald-700 font-semibold block truncate">PIX: ${escapeHtml(f.pix)}</span>` : ''}
                        ${Number(f.valorMaoDeObra || 0) > 0 ? `<span class="text-[10px] text-indigo-700 font-bold block">Mão de obra: ${formatMoney(Number(f.valorMaoDeObra))}</span>` : ''}
                    </div>
                </div>
                <div class="text-right shrink-0">
                    <span class="text-xs font-extrabold text-indigo-700 block">${osCount} O.S.</span>
                    <span class="text-[10px] text-slate-400 font-semibold uppercase">vinculadas</span>
                </div>
            </div>
        `;
    }).join('');
}

function selectFuncionario(id) {
    activeFuncionarioId = String(id);
    const func = funcionariosList.find((f) => String(f.id) === activeFuncionarioId);
    if (!func) return;

    renderFuncionariosList();

    document.getElementById('func-empty-state')?.classList.add('hidden');
    const card = document.getElementById('func-detail-card');
    if (card) {
        card.classList.remove('hidden');
        card.classList.add('flex');
    }

    const initials = (func.nome || 'FN').split(' ').filter(Boolean).map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'FN';
    document.getElementById('func-avatar').textContent = initials;
    document.getElementById('func-detail-nome').textContent = func.nome || '';

    const statusBadge = document.getElementById('func-detail-status');
    if (statusBadge) {
        if (func.ativo !== false) {
            statusBadge.textContent = 'Ativo';
            statusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800';
        } else {
            statusBadge.textContent = 'Inativo';
            statusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600';
        }
    }

    const espEl = document.getElementById('func-detail-especialidade');
    if (espEl) {
        espEl.textContent = func.especialidade || 'Prestador de serviços sob demanda';
    }

    document.getElementById('func-detail-cpf').textContent = func.cpf || 'Não informado';
    document.getElementById('func-detail-pix').textContent = func.pix || 'Não informado';
    document.getElementById('func-detail-telefone').textContent = func.telefone || 'Não informado';
    document.getElementById('func-detail-endereco').textContent = func.endereco || 'Não informado';
    const maoObraEl = document.getElementById('func-detail-mao-obra');
    if (maoObraEl) {
        const val = Number(func.valorMaoDeObra || 0);
        maoObraEl.textContent = val > 0 ? formatMoney(val) : 'Não definido';
    }

    const obsEl = document.getElementById('func-detail-observacoes');
    if (obsEl) {
        if (func.observacoes) {
            obsEl.textContent = `Obs.: ${func.observacoes}`;
            obsEl.classList.remove('hidden');
        } else {
            obsEl.classList.add('hidden');
        }
    }

    renderFuncionarioOrcamentos(func);
}

function renderFuncionarioOrcamentos(func) {
    const container = document.getElementById('funcionario-orcamentos-list');
    const countEl = document.getElementById('func-orc-count');
    const totalEl = document.getElementById('func-detail-os-total');
    const pendenteEl = document.getElementById('func-detail-os-mao-obra-pendente');
    const totalMaoObraEl = document.getElementById('func-detail-os-mao-obra-total');
    if (!container) return;

    const vinculados = orcamentosList.filter((o) => o.funcionarioId && String(o.funcionarioId) === String(func.id));
    const somaMaoObra = vinculados.reduce((acc, o) => acc + Number(o.valorMaoDeObraFuncionario || 0), 0);
    const somaPendente = vinculados.reduce((acc, o) => {
        const st = (o.status || '').toUpperCase();
        const elegivel = (st === 'APROVADO' || st === 'CONCLUIDO') && !o.maoDeObraFuncionarioPaga;
        return acc + (elegivel ? Number(o.valorMaoDeObraFuncionario || 0) : 0);
    }, 0);

    if (totalEl) totalEl.textContent = vinculados.length;
    if (pendenteEl) pendenteEl.textContent = formatMoney(somaPendente);
    if (totalMaoObraEl) totalMaoObraEl.textContent = formatMoney(somaMaoObra);
    if (countEl) countEl.textContent = `${vinculados.length} registro(s)`;

    if (vinculados.length === 0) {
        container.innerHTML = `
            <div class="p-4 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                Nenhuma Ordem de Serviço vinculada a este funcionário ainda.
            </div>
        `;
        return;
    }

    container.innerHTML = vinculados.map((o) => {
        const badge = getOrcamentoStatusBadge(o.status);
        const numFmt = formatNumeroOrcamento(o.numero);
        const veiculoInfo = [o.veiculo, o.placa].filter(Boolean).join(' • ') || 'Veículo não informado';
        const maoObraFunc = Number(o.valorMaoDeObraFuncionario || 0);
        const statusUp = (o.status || '').toUpperCase();
        const elegivelRepasse = (statusUp === 'APROVADO' || statusUp === 'CONCLUIDO') && maoObraFunc > 0;
        const repassePago = Boolean(o.maoDeObraFuncionarioPaga);

        return `
            <div onclick="abrirOrcamentoDoCliente(${o.id})"
                class="p-3 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 cursor-pointer transition flex items-center justify-between gap-2">
                <div class="min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="text-xs font-black text-slate-900">O.S. Nº ${numFmt}</span>
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}">${badge.label}</span>
                        ${o.pago ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Cliente Pago</span>' : ''}
                        ${elegivelRepasse ? (repassePago
                            ? '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 border border-indigo-200">Mão de obra paga</span>'
                            : '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">Mão de obra a pagar</span>') : ''}
                    </div>
                    <p class="text-xs font-bold text-slate-800 truncate mt-0.5">${escapeHtml(o.clienteNome || 'Cliente')}</p>
                    <p class="text-[11px] text-slate-500 truncate">${escapeHtml(veiculoInfo)}</p>
                </div>
                <div class="text-right shrink-0 flex flex-col items-end gap-1">
                    <strong class="text-xs font-black text-indigo-700 block">Mão de obra: ${formatMoney(maoObraFunc)}</strong>
                    <span class="text-[11px] text-slate-500 font-semibold block">Total O.S.: ${formatMoney(Number(o.totalGeral || 0))}</span>
                    <div class="flex items-center gap-2">
                        <span class="text-[10px] text-slate-400">${o.dataEntrada ? formatDateBr(o.dataEntrada) : formatDateBr(o.dataRegistro)}</span>
                        ${elegivelRepasse && !repassePago ? `
                        <button type="button" onclick="event.stopPropagation(); pagarMaoDeObraOs(${o.id})"
                            class="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] transition">
                            Pagar
                        </button>` : ''}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function copiarPixFuncionario() {
    if (!activeFuncionarioId) return;
    const func = funcionariosList.find((f) => String(f.id) === activeFuncionarioId);
    if (!func || !func.pix) {
        showToast('Este funcionário não possui chave PIX cadastrada.', 'info');
        return;
    }
    copiarTextoRapido(func.pix, `Chave PIX de ${func.nome}`);
}

function criarOsParaFuncionarioAtivo() {
    if (!activeFuncionarioId) return;
    const funcId = activeFuncionarioId;
    switchMainTab('orcamentos');
    novoOrcamento().then(() => {
        const select = document.getElementById('orc-select-funcionario');
        if (select) {
            select.value = funcId;
        }
        vincularFuncionarioNaOs(funcId);
    });
}

function openNewFuncionarioModal() {
    document.getElementById('modal-funcionario-title').textContent = 'Cadastrar Novo Funcionário';
    document.getElementById('funcionario-form').reset();
    document.getElementById('funcionario-id').value = '';
    if (document.getElementById('input-func-mao-obra')) document.getElementById('input-func-mao-obra').value = '';
    document.getElementById('input-func-ativo').checked = true;
    document.getElementById('modal-funcionario').classList.remove('hidden');
    setTimeout(() => document.getElementById('input-func-nome').focus(), 100);
}

function openEditFuncionarioModal() {
    if (!activeFuncionarioId) return;
    const func = funcionariosList.find((f) => String(f.id) === activeFuncionarioId);
    if (!func) return;

    document.getElementById('modal-funcionario-title').textContent = 'Editar Funcionário';
    document.getElementById('funcionario-id').value = func.id;
    document.getElementById('input-func-nome').value = func.nome || '';
    document.getElementById('input-func-cpf').value = func.cpf || '';
    document.getElementById('input-func-telefone').value = func.telefone || '';
    document.getElementById('input-func-pix').value = func.pix || '';
    document.getElementById('input-func-endereco').value = func.endereco || '';
    document.getElementById('input-func-especialidade').value = func.especialidade || '';
    const maoObraInput = document.getElementById('input-func-mao-obra');
    if (maoObraInput) {
        maoObraInput.value = Number(func.valorMaoDeObra || 0) > 0 ? Number(func.valorMaoDeObra).toFixed(2) : '';
    }
    document.getElementById('input-func-observacoes').value = func.observacoes || '';
    document.getElementById('input-func-ativo').checked = func.ativo !== false;

    document.getElementById('modal-funcionario').classList.remove('hidden');
}

function closeFuncionarioModal() {
    document.getElementById('modal-funcionario').classList.add('hidden');
}

async function handleSaveFuncionario(e) {
    e.preventDefault();
    const funcId = document.getElementById('funcionario-id').value;
    const isEditing = funcId !== '';

    const maoObraRaw = parseFloat(document.getElementById('input-func-mao-obra')?.value || '0');
    const payload = {
        nome: document.getElementById('input-func-nome').value.trim(),
        cpf: document.getElementById('input-func-cpf').value.trim(),
        telefone: document.getElementById('input-func-telefone').value.trim(),
        pix: document.getElementById('input-func-pix').value.trim(),
        endereco: document.getElementById('input-func-endereco').value.trim(),
        especialidade: document.getElementById('input-func-especialidade').value.trim() || null,
        valorMaoDeObra: !isNaN(maoObraRaw) && maoObraRaw > 0 ? maoObraRaw : 0,
        observacoes: document.getElementById('input-func-observacoes').value.trim() || null,
        ativo: document.getElementById('input-func-ativo').checked
    };

    if (!payload.nome || !payload.telefone || !payload.cpf || !payload.pix || !payload.endereco) {
        showToast('Preencha Nome, CPF, Chave PIX, Número de Contato e Endereço.', 'error');
        return;
    }

    try {
        const response = await fetch(isEditing ? `${API_URL}/api/funcionarios/${funcId}` : `${API_URL}/api/funcionarios`, {
            method: isEditing ? 'PUT' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload)
        });
        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Falha ao salvar funcionário.');
        }

        activeFuncionarioId = String(respData.id);
        await fetchFuncionariosData();
        selectFuncionario(activeFuncionarioId);
        closeFuncionarioModal();
        showToast(isEditing ? 'Funcionário atualizado com sucesso!' : 'Funcionário cadastrado com sucesso!', 'success');
    } catch (err) {
        showToast(err.message || 'Não foi possível salvar o funcionário.', 'error');
    }
}

async function deleteActiveFuncionario() {
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem excluir funcionários.', 'error');
        return;
    }
    if (!activeFuncionarioId) return;
    const func = funcionariosList.find((f) => String(f.id) === activeFuncionarioId);
    if (!func || !confirm(`Excluir o funcionário "${func.nome}"?\nAs O.S. antigas manterão o nome registrado no histórico.`)) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/funcionarios/${activeFuncionarioId}`, {
            method: 'DELETE',
            credentials: 'same-origin'
        });
        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.message || 'Não foi possível excluir o funcionário.');
        }

        activeFuncionarioId = null;
        document.getElementById('func-detail-card')?.classList.add('hidden');
        document.getElementById('func-detail-card')?.classList.remove('flex');
        document.getElementById('func-empty-state')?.classList.remove('hidden');

        await Promise.all([fetchFuncionariosData(), loadOrcamentos()]);
        showToast('Funcionário excluído com sucesso.', 'info');
    } catch (err) {
        showToast(err.message || 'Erro ao excluir funcionário.', 'error');
    }
}

// ==========================================
// MÓDULO DE ORÇAMENTOS & O.S. (SIM CAR RISCOS E MOSSAS)
// ==========================================
const EMPRESA_CNPJ_PADRAO = '44.884.733/0001-01';
const EMPRESA_WHATSAPP_PADRAO = '(71) 98706-8152';

let orcamentosList = [];
let orcamentoFilterStatus = 'TODOS';
let activeOrcamentoId = null;

function formatNumeroOrcamento(num) {
    const n = Number(num || 0);
    return String(n > 0 ? n : 1).padStart(4, '0');
}

function formatDateBr(isoDate) {
    if (!isoDate) return '';
    const parts = String(isoDate).split('T')[0].split('-');
    if (parts.length !== 3) return String(isoDate);
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getOrcamentoStatusBadge(status) {
    const s = String(status || 'PENDENTE').toUpperCase();
    if (s === 'APROVADO') {
        return { label: 'Em Serviço', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
    }
    if (s === 'CONCLUIDO') {
        return { label: 'Concluído', cls: 'bg-blue-100 text-blue-800 border-blue-200' };
    }
    if (s === 'CANCELADO') {
        return { label: 'Cancelado', cls: 'bg-rose-100 text-rose-800 border-rose-200' };
    }
    return { label: 'Pendente', cls: 'bg-amber-100 text-amber-800 border-amber-200' };
}

function popularSelectClientesOrcamento() {
    const select = document.getElementById('orc-select-cliente');
    if (!select) return;
    const valorAtual = select.value;
    select.innerHTML = '<option value="">-- Cliente avulso / digitar manualmente --</option>';
    const ordenados = [...customers].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    ordenados.forEach((c) => {
        const opt = document.createElement('option');
        opt.value = c.id;
        const veiculoTag = c.vehicle ? ` • ${c.vehicle}` : '';
        const placaTag = c.plate ? ` (${c.plate})` : '';
        opt.textContent = `${c.name}${c.phone ? ' • ' + c.phone : ''}${veiculoTag}${placaTag}`;
        select.appendChild(opt);
    });
    if (valorAtual) select.value = valorAtual;
}

function preencherClienteNoOrcamento(clienteId) {
    if (!clienteId) return;
    const customer = customers.find((c) => String(c.id) === String(clienteId));
    if (!customer) return;
    document.getElementById('orc-cliente-nome').value = customer.name || '';
    document.getElementById('orc-cliente-telefone').value = customer.phone || '';
    if (customer.address) {
        document.getElementById('orc-cliente-endereco').value = customer.address;
    }
    if (customer.vehicle) {
        document.getElementById('orc-veiculo').value = customer.vehicle;
    }
    if (customer.plate) {
        document.getElementById('orc-placa').value = customer.plate;
    }
    if (customer.color) {
        document.getElementById('orc-cor').value = customer.color;
    }
    if (customer.year) {
        document.getElementById('orc-ano').value = customer.year;
    }
}

function popularSelectFuncionariosOrcamento() {
    const select = document.getElementById('orc-select-funcionario');
    if (!select) return;
    const valorAtual = select.value;
    select.innerHTML = '<option value="">-- Sem prestador vinculado / equipe interna --</option>';

    const ordenados = [...funcionariosList].sort((a, b) => (a.nome || '').localeCompare(b.nome || ''));
    ordenados.forEach((f) => {
        if (f.ativo === false && String(f.id) !== String(valorAtual)) {
            return;
        }
        const opt = document.createElement('option');
        opt.value = f.id;
        const espTag = f.especialidade ? ` • ${f.especialidade}` : '';
        const inativoTag = f.ativo === false ? ' [Inativo]' : '';
        opt.textContent = `${f.nome}${espTag}${f.telefone ? ' • ' + f.telefone : ''}${inativoTag}`;
        select.appendChild(opt);
    });
    if (valorAtual) select.value = valorAtual;
}

function vincularFuncionarioNaOs(funcId, autoFillMaoObra = true) {
    const infoEl = document.getElementById('orc-funcionario-info');
    const respInput = document.getElementById('orc-responsavel');
    const funcMaoObraInput = document.getElementById('orc-func-mao-obra');
    if (!funcId) {
        if (infoEl) {
            infoEl.textContent = '';
            infoEl.classList.add('hidden');
        }
        if (autoFillMaoObra && funcMaoObraInput) {
            funcMaoObraInput.value = '0.00';
        }
        return;
    }

    const func = funcionariosList.find((f) => String(f.id) === String(funcId));
    if (!func) {
        if (infoEl) infoEl.classList.add('hidden');
        return;
    }

    if (respInput) {
        respInput.value = func.nome || '';
    }
    const valorFunc = Number(func.valorMaoDeObra || 0);
    if (autoFillMaoObra && funcMaoObraInput) {
        funcMaoObraInput.value = valorFunc.toFixed(2);
    }
    if (infoEl) {
        const detalhes = [
            func.especialidade ? func.especialidade : '',
            valorFunc > 0 ? `Mão de obra padrão: ${formatMoney(valorFunc)}` : '',
            func.telefone ? `Contato: ${func.telefone}` : '',
            func.pix ? `PIX: ${func.pix}` : ''
        ].filter(Boolean).join(' • ');
        infoEl.textContent = `Prestador vinculado: ${func.nome}${detalhes ? ' (' + detalhes + ')' : ''}`;
        infoEl.classList.remove('hidden');
    }
}

function toggleOrcamentoPagoFields() {
    const pagoCheck = document.getElementById('orc-pago');
    const container = document.getElementById('orc-forma-pago-container');
    if (!pagoCheck || !container) return;
    if (pagoCheck.checked) {
        container.classList.remove('hidden');
        container.classList.add('flex');
    } else {
        container.classList.add('hidden');
        container.classList.remove('flex');
    }
}

async function loadOrcamentos() {
    try {
        const response = await fetch(`${API_URL}/api/orcamentos`, { credentials: 'same-origin' });
        if (response.status === 401) {
            window.location.replace('login.html');
            return;
        }
        if (!response.ok) {
            throw new Error('Falha ao carregar orçamentos.');
        }
        const data = await response.json();
        orcamentosList = Array.isArray(data) ? data : [];
        atualizarStatsOrcamentos();
        renderOrcamentosList();
        renderFuncionariosList();
        updateGlobalStats();

        if (activeOrcamentoId) {
            const existe = orcamentosList.find((o) => String(o.id) === String(activeOrcamentoId));
            if (existe) {
                selecionarOrcamento(existe.id);
                return;
            }
        }
        if (!document.getElementById('orc-id')?.value) {
            await novoOrcamento();
        }
    } catch (err) {
        console.error(err);
        showToast('Erro ao carregar orçamentos e O.S.', 'error');
    }
}

function atualizarStatsOrcamentos() {
    const total = orcamentosList.length;
    const pendentes = orcamentosList.filter((o) => (o.status || 'PENDENTE').toUpperCase() === 'PENDENTE').length;
    const aprovados = orcamentosList.filter((o) => (o.status || '').toUpperCase() === 'APROVADO').length;
    const concluidos = orcamentosList.filter((o) => (o.status || '').toUpperCase() === 'CONCLUIDO').length;
    const naoPagas = orcamentosList.filter((o) => {
        const st = (o.status || '').toUpperCase();
        return (st === 'APROVADO' || st === 'CONCLUIDO') && !o.pago;
    }).length;

    const elTotal = document.getElementById('orc-stat-total');
    const elPend = document.getElementById('orc-stat-pendentes');
    const elAprov = document.getElementById('orc-stat-aprovados');
    const elConc = document.getElementById('orc-stat-concluidos');
    const elNaoPagas = document.getElementById('orc-stat-nao-pagas');
    const elHeaderAtivas = document.getElementById('stat-os-ativas');

    if (elTotal) elTotal.textContent = total;
    if (elPend) elPend.textContent = pendentes;
    if (elAprov) elAprov.textContent = aprovados;
    if (elConc) elConc.textContent = concluidos;
    if (elNaoPagas) elNaoPagas.textContent = naoPagas;
    if (elHeaderAtivas) elHeaderAtivas.textContent = aprovados;
}

function setOrcamentoFilterStatus(status) {
    orcamentoFilterStatus = status;
    ['TODOS', 'PENDENTE', 'APROVADO', 'CONCLUIDO', 'AGUARDANDO_PGTO', 'CANCELADO'].forEach((s) => {
        const btn = document.getElementById(`orc-filter-${s}`);
        if (!btn) return;
        if (s === status) {
            btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-white transition';
        } else if (s === 'AGUARDANDO_PGTO') {
            btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 transition';
        } else {
            btn.className = 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-600 hover:bg-slate-200 transition';
        }
    });
    renderOrcamentosList();
}

function renderOrcamentosList() {
    const container = document.getElementById('orcamento-list');
    const countEl = document.getElementById('orc-list-count');
    if (!container) return;

    const query = (document.getElementById('orc-search-input')?.value || '').trim().toLowerCase();
    const filtrados = orcamentosList.filter((o) => {
        const st = (o.status || 'PENDENTE').toUpperCase();
        if (orcamentoFilterStatus === 'AGUARDANDO_PGTO') {
            if (o.pago || (st !== 'APROVADO' && st !== 'CONCLUIDO')) {
                return false;
            }
        } else if (orcamentoFilterStatus !== 'TODOS' && st !== orcamentoFilterStatus) {
            return false;
        }
        if (!query) return true;
        const numStr = formatNumeroOrcamento(o.numero);
        const haystack = [
            numStr,
            String(o.numero || ''),
            o.clienteNome || '',
            o.clienteTelefone || '',
            o.veiculo || '',
            o.placa || '',
            o.responsavel || ''
        ].join(' ').toLowerCase();
        return haystack.includes(query);
    });

    if (countEl) countEl.textContent = filtrados.length;

    if (filtrados.length === 0) {
        container.innerHTML = `
            <div class="p-8 text-center text-slate-400 flex flex-col items-center gap-2">
                <i class="fa-solid fa-file-invoice text-2xl text-slate-300"></i>
                <span class="text-xs font-semibold">Nenhum orçamento ou O.S. encontrado.</span>
            </div>`;
        return;
    }

    container.innerHTML = filtrados.map((o) => {
        const isSelected = String(o.id) === String(activeOrcamentoId);
        const st = (o.status || 'PENDENTE').toUpperCase();
        const badge = getOrcamentoStatusBadge(st);
        const numFmt = formatNumeroOrcamento(o.numero);
        const veiculoInfo = [o.veiculo, o.placa].filter(Boolean).join(' • ') || 'Veículo não informado';
        const maoObraFunc = Number(o.valorMaoDeObraFuncionario || 0);

        let pgtoBadge = '';
        if (o.pago) {
            pgtoBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Pago</span>';
        } else if (st === 'CONCLUIDO') {
            pgtoBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">Não Pago</span>';
        } else if (st === 'APROVADO') {
            pgtoBadge = '<span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">Aguard. Pgto</span>';
        }

        return `
            <div onclick="selecionarOrcamento(${o.id})"
                class="p-3.5 cursor-pointer transition ${isSelected ? 'bg-blue-50/80 border-l-4 border-blue-600' : 'hover:bg-slate-50'}">
                <div class="flex items-center justify-between gap-2 mb-1">
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs font-black text-slate-900">Nº ${numFmt}</span>
                        ${o.lancadoFinanceiro ? '<i class="fa-solid fa-circle-check text-emerald-500 text-xs" title="Lançado no Financeiro"></i>' : ''}
                    </div>
                    <div class="flex items-center gap-1 flex-wrap justify-end">
                        ${pgtoBadge}
                        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.cls}">${badge.label}</span>
                    </div>
                </div>
                <p class="font-bold text-slate-800 text-sm truncate">${escapeHtml(o.clienteNome || 'Cliente')}</p>
                <p class="text-xs text-slate-500 truncate mt-0.5">${escapeHtml(veiculoInfo)}</p>
                ${(o.responsavel || maoObraFunc > 0) ? `<p class="text-[11px] text-indigo-700 font-semibold truncate mt-0.5"><i class="fa-solid fa-user-gear text-[10px] mr-1"></i>${escapeHtml(o.responsavel || 'Colaborador')}${maoObraFunc > 0 ? ' • Mão de obra: ' + formatMoney(maoObraFunc) : ''}</p>` : ''}
                <div class="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 text-xs">
                    <span class="text-slate-400">${o.dataEntrada ? formatDateBr(o.dataEntrada) : formatDateBr(o.dataRegistro)}</span>
                    <strong class="text-blue-700 font-black">${formatMoney(Number(o.totalGeral || 0))}</strong>
                </div>
            </div>`;
    }).join('');
}

async function novoOrcamento() {
    activeOrcamentoId = null;
    document.getElementById('orc-id').value = '';
    document.getElementById('orc-select-cliente').value = '';
    if (document.getElementById('orc-select-funcionario')) document.getElementById('orc-select-funcionario').value = '';
    if (document.getElementById('orc-funcionario-info')) document.getElementById('orc-funcionario-info').classList.add('hidden');
    document.getElementById('orc-status').value = 'PENDENTE';
    document.getElementById('orc-cliente-nome').value = '';
    document.getElementById('orc-cliente-telefone').value = '';
    document.getElementById('orc-cliente-endereco').value = '';
    document.getElementById('orc-veiculo').value = '';
    document.getElementById('orc-placa').value = '';
    document.getElementById('orc-cor').value = '';
    document.getElementById('orc-ano').value = '';
    if (document.getElementById('orc-km')) document.getElementById('orc-km').value = '';
    if (document.getElementById('orc-responsavel')) document.getElementById('orc-responsavel').value = '';
    if (document.getElementById('orc-func-mao-obra')) document.getElementById('orc-func-mao-obra').value = '0.00';

    const pagoCheck = document.getElementById('orc-pago');
    if (pagoCheck) {
        pagoCheck.checked = false;
        pagoCheck.disabled = false;
    }
    const formaPagoEl = document.getElementById('orc-forma-pago');
    if (formaPagoEl) {
        formaPagoEl.value = 'DINHEIRO';
        formaPagoEl.disabled = false;
    }
    const pagoHint = document.getElementById('orc-pago-hint');
    if (pagoHint) {
        pagoHint.textContent = 'Ao aprovar, a O.S. vai automaticamente para o financeiro como A Receber até ser marcada como paga.';
        pagoHint.className = 'text-[11px] text-slate-500 block';
    }
    toggleOrcamentoPagoFields();
    document.getElementById('orc-data-entrada').value = getTodayIsoDate();
    document.getElementById('orc-data-retirada').value = '';
    document.getElementById('orc-terceiros').value = '0.00';
    document.getElementById('orc-material').value = '0.00';
    document.getElementById('orc-mao-obra').value = '0.00';
    document.getElementById('orc-validade').value = '30';
    document.getElementById('orc-observacoes').value = '';

    document.querySelectorAll('input[name="orc-pagamento"]').forEach((cb) => {
        cb.checked = false;
    });

    const tbody = document.getElementById('orc-itens-body');
    if (tbody) {
        tbody.innerHTML = '';
        adicionarLinhaOrcamento();
        adicionarLinhaOrcamento();
        adicionarLinhaOrcamento();
    }

    const btnExcluir = document.getElementById('btn-orc-excluir');
    if (btnExcluir) {
        btnExcluir.classList.add('hidden');
        btnExcluir.classList.remove('flex');
    }

    const btnFin = document.getElementById('btn-orc-financeiro');
    if (btnFin) {
        btnFin.classList.add('hidden');
        btnFin.classList.remove('flex');
    }
    const btnPagar = document.getElementById('btn-orc-pagar');
    if (btnPagar) {
        btnPagar.classList.add('hidden');
        btnPagar.classList.remove('flex');
    }
    const badgeFin = document.getElementById('orc-badge-financeiro');
    if (badgeFin) badgeFin.classList.add('hidden');
    const badgePgto = document.getElementById('orc-badge-pagamento');
    if (badgePgto) badgePgto.classList.add('hidden');

    try {
        const resp = await fetch(`${API_URL}/api/orcamentos/proximo-numero`, { credentials: 'same-origin' });
        if (resp.ok) {
            const data = await resp.json();
            document.getElementById('orc-numero').value = data.proximoNumero || 1;
        } else {
            document.getElementById('orc-numero').value = (orcamentosList.length + 1);
        }
    } catch (e) {
        document.getElementById('orc-numero').value = (orcamentosList.length + 1);
    }

    recalcularTotalOrcamento();
    renderOrcamentosList();
}

function selecionarOrcamento(id) {
    const orc = orcamentosList.find((o) => String(o.id) === String(id));
    if (!orc) return;

    activeOrcamentoId = orc.id;
    document.getElementById('orc-id').value = orc.id;
    document.getElementById('orc-numero').value = orc.numero || 1;
    document.getElementById('orc-select-cliente').value = orc.clienteId ? String(orc.clienteId) : '';
    const selectFunc = document.getElementById('orc-select-funcionario');
    if (selectFunc) {
        selectFunc.value = orc.funcionarioId ? String(orc.funcionarioId) : '';
        popularSelectFuncionariosOrcamento();
        selectFunc.value = orc.funcionarioId ? String(orc.funcionarioId) : '';
        vincularFuncionarioNaOs(orc.funcionarioId ? String(orc.funcionarioId) : '', false);
    }
    document.getElementById('orc-status').value = (orc.status || 'PENDENTE').toUpperCase();
    document.getElementById('orc-cliente-nome').value = orc.clienteNome || '';
    document.getElementById('orc-cliente-telefone').value = orc.clienteTelefone || '';
    document.getElementById('orc-cliente-endereco').value = orc.clienteEndereco || '';
    document.getElementById('orc-veiculo').value = orc.veiculo || '';
    document.getElementById('orc-placa').value = orc.placa || '';
    document.getElementById('orc-cor').value = orc.cor || '';
    document.getElementById('orc-ano').value = orc.anoFabricacao || '';
    if (document.getElementById('orc-km')) document.getElementById('orc-km').value = orc.quilometragem || '';
    if (document.getElementById('orc-responsavel')) document.getElementById('orc-responsavel').value = orc.responsavel || '';
    if (document.getElementById('orc-func-mao-obra')) {
        document.getElementById('orc-func-mao-obra').value = Number(orc.valorMaoDeObraFuncionario || 0).toFixed(2);
    }

    const pagoCheck = document.getElementById('orc-pago');
    const formaPagoEl = document.getElementById('orc-forma-pago');
    const pagoHint = document.getElementById('orc-pago-hint');
    const stUpper = (orc.status || 'PENDENTE').toUpperCase();
    const jaPago = Boolean(orc.pago);

    if (pagoCheck) {
        pagoCheck.checked = jaPago;
        pagoCheck.disabled = jaPago;
    }
    if (formaPagoEl) {
        formaPagoEl.value = orc.formaPagamentoRecebida || 'DINHEIRO';
        formaPagoEl.disabled = jaPago;
    }
    if (pagoHint) {
        if (jaPago) {
            const dtPgto = orc.dataPagamento ? ` em ${formatDate(orc.dataPagamento)}` : '';
            const via = orc.formaPagamentoRecebida ? ` via ${getPaymentMethodName(orc.formaPagamentoRecebida)}` : '';
            pagoHint.textContent = `Serviço já pago${via}${dtPgto}.`;
            pagoHint.className = 'text-[11px] text-emerald-700 font-bold block';
        } else if (stUpper === 'CONCLUIDO') {
            pagoHint.textContent = 'Atenção: O.S. concluída, porém ainda não paga pelo cliente!';
            pagoHint.className = 'text-[11px] text-rose-600 font-bold block';
        } else {
            pagoHint.textContent = 'Ao aprovar, a O.S. vai automaticamente para o financeiro como A Receber até ser marcada como paga.';
            pagoHint.className = 'text-[11px] text-slate-500 block';
        }
    }
    toggleOrcamentoPagoFields();
    document.getElementById('orc-data-entrada').value = orc.dataEntrada ? String(orc.dataEntrada).split('T')[0] : '';
    document.getElementById('orc-data-retirada').value = orc.dataRetirada ? String(orc.dataRetirada).split('T')[0] : '';
    document.getElementById('orc-terceiros').value = Number(orc.servicosTerceiros || 0).toFixed(2);
    document.getElementById('orc-material').value = Number(orc.materialUsado || 0).toFixed(2);
    document.getElementById('orc-mao-obra').value = Number(orc.maoDeObra || 0).toFixed(2);
    document.getElementById('orc-validade').value = orc.validadeDias || 30;
    document.getElementById('orc-observacoes').value = orc.observacoes || '';

    const formas = String(orc.formaPagamento || '')
        .toUpperCase()
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    document.querySelectorAll('input[name="orc-pagamento"]').forEach((cb) => {
        cb.checked = formas.includes(cb.value.toUpperCase());
    });

    const tbody = document.getElementById('orc-itens-body');
    if (tbody) {
        tbody.innerHTML = '';
        if (orc.itens && orc.itens.length > 0) {
            orc.itens.forEach((item) => {
                adicionarLinhaOrcamento(item.descricao || '', item.valor !== undefined && item.valor !== null ? Number(item.valor).toFixed(2) : '');
            });
        } else {
            adicionarLinhaOrcamento();
        }
    }

    const btnExcluir = document.getElementById('btn-orc-excluir');
    if (btnExcluir) {
        if (currentUserIsAdmin) {
            btnExcluir.classList.remove('hidden');
            btnExcluir.classList.add('flex');
        } else {
            btnExcluir.classList.add('hidden');
            btnExcluir.classList.remove('flex');
        }
    }

    const btnFin = document.getElementById('btn-orc-financeiro');
    const btnPagar = document.getElementById('btn-orc-pagar');
    const badgeFin = document.getElementById('orc-badge-financeiro');
    const badgePgto = document.getElementById('orc-badge-pagamento');

    if (badgePgto) {
        if (jaPago) {
            badgePgto.textContent = 'Serviço Pago';
            badgePgto.className = 'text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border border-emerald-300 bg-emerald-100 text-emerald-800';
            badgePgto.classList.remove('hidden');
        } else if (stUpper === 'CONCLUIDO') {
            badgePgto.textContent = 'Concluído • Não Pago';
            badgePgto.className = 'text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border border-rose-300 bg-rose-100 text-rose-800';
            badgePgto.classList.remove('hidden');
        } else if (stUpper === 'APROVADO') {
            badgePgto.textContent = 'Aguardando Pagamento';
            badgePgto.className = 'text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border border-amber-300 bg-amber-50 text-amber-800';
            badgePgto.classList.remove('hidden');
        } else {
            badgePgto.classList.add('hidden');
        }
    }

    if (btnPagar) {
        if (!jaPago && stUpper !== 'CANCELADO' && Number(orc.totalGeral || 0) > 0) {
            btnPagar.classList.remove('hidden');
            btnPagar.classList.add('flex');
        } else {
            btnPagar.classList.add('hidden');
            btnPagar.classList.remove('flex');
        }
    }

    if (orc.lancadoFinanceiro) {
        if (badgeFin) badgeFin.classList.remove('hidden');
        if (btnFin) {
            btnFin.classList.add('hidden');
            btnFin.classList.remove('flex');
        }
    } else {
        if (badgeFin) badgeFin.classList.add('hidden');
        if (btnFin) {
            btnFin.classList.remove('hidden');
            btnFin.classList.add('flex');
        }
    }

    recalcularTotalOrcamento();
    renderOrcamentosList();
}

function adicionarLinhaOrcamento(descricao = '', valor = '') {
    const tbody = document.getElementById('orc-itens-body');
    if (!tbody) return;
    const tr = document.createElement('tr');
    tr.className = 'orc-item-row';
    tr.innerHTML = `
        <td class="p-2">
            <input type="text" class="orc-item-desc w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 text-xs sm:text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="Descreva o serviço a executar..." value="${escapeHtml(descricao)}">
        </td>
        <td class="p-2">
            <input type="number" step="0.01" min="0" oninput="recalcularTotalOrcamento()"
                class="orc-item-valor w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-right text-slate-800 text-xs sm:text-sm font-bold focus:outline-none focus:ring-1 focus:ring-blue-500"
                placeholder="0,00" value="${valor}">
        </td>
        <td class="p-2 text-center">
            <button type="button" onclick="removerLinhaOrcamento(this)" title="Remover linha"
                class="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg transition">
                <i class="fa-solid fa-trash-can text-xs"></i>
            </button>
        </td>`;
    tbody.appendChild(tr);
}

function removerLinhaOrcamento(btn) {
    const tbody = document.getElementById('orc-itens-body');
    if (!tbody) return;
    const rows = tbody.querySelectorAll('.orc-item-row');
    if (rows.length <= 1) {
        const row = rows[0];
        if (row) {
            row.querySelector('.orc-item-desc').value = '';
            row.querySelector('.orc-item-valor').value = '';
        }
    } else {
        btn.closest('.orc-item-row')?.remove();
    }
    recalcularTotalOrcamento();
}

function recalcularTotalOrcamento() {
    let somaItens = 0;
    document.querySelectorAll('#orc-itens-body .orc-item-row').forEach((row) => {
        const val = parseFloat(row.querySelector('.orc-item-valor')?.value || '0');
        if (!isNaN(val) && val > 0) somaItens += val;
    });

    const terceiros = Math.max(0, parseFloat(document.getElementById('orc-terceiros')?.value || '0') || 0);
    const material = Math.max(0, parseFloat(document.getElementById('orc-material')?.value || '0') || 0);
    const maoObra = Math.max(0, parseFloat(document.getElementById('orc-mao-obra')?.value || '0') || 0);
    const total = somaItens + terceiros + material + maoObra;

    const totalEl = document.getElementById('orc-total-geral');
    if (totalEl) totalEl.textContent = formatMoney(total);

    const validade = parseInt(document.getElementById('orc-validade')?.value || '30', 10) || 30;
    const validadeLabel = document.getElementById('orc-validade-label');
    if (validadeLabel) validadeLabel.textContent = validade;

    return total;
}

function coletarDadosFormularioOrcamento() {
    const itens = [];
    document.querySelectorAll('#orc-itens-body .orc-item-row').forEach((row, index) => {
        const descricao = (row.querySelector('.orc-item-desc')?.value || '').trim();
        const valorRaw = parseFloat(row.querySelector('.orc-item-valor')?.value || '0');
        const valor = !isNaN(valorRaw) && valorRaw > 0 ? valorRaw : 0;
        if (descricao || valor > 0) {
            itens.push({
                descricao: descricao || 'Serviço',
                valor: valor,
                ordem: index
            });
        }
    });

    const formasPagamento = [];
    document.querySelectorAll('input[name="orc-pagamento"]:checked').forEach((cb) => {
        formasPagamento.push(cb.value);
    });

    const clienteIdVal = document.getElementById('orc-select-cliente')?.value;
    const funcionarioIdVal = document.getElementById('orc-select-funcionario')?.value;
    const servicosTerceiros = Math.max(0, parseFloat(document.getElementById('orc-terceiros')?.value || '0') || 0);
    const materialUsado = Math.max(0, parseFloat(document.getElementById('orc-material')?.value || '0') || 0);
    const maoDeObra = Math.max(0, parseFloat(document.getElementById('orc-mao-obra')?.value || '0') || 0);
    const totalGeral = recalcularTotalOrcamento();

    return {
        id: document.getElementById('orc-id')?.value ? Number(document.getElementById('orc-id').value) : null,
        numero: parseInt(document.getElementById('orc-numero')?.value || '1', 10) || 1,
        clienteId: clienteIdVal ? Number(clienteIdVal) : null,
        clienteNome: (document.getElementById('orc-cliente-nome')?.value || '').trim(),
        clienteTelefone: (document.getElementById('orc-cliente-telefone')?.value || '').trim(),
        clienteEndereco: (document.getElementById('orc-cliente-endereco')?.value || '').trim(),
        veiculo: (document.getElementById('orc-veiculo')?.value || '').trim(),
        placa: (document.getElementById('orc-placa')?.value || '').trim().toUpperCase(),
        cor: (document.getElementById('orc-cor')?.value || '').trim(),
        anoFabricacao: (document.getElementById('orc-ano')?.value || '').trim(),
        quilometragem: (document.getElementById('orc-km')?.value || '').trim(),
        funcionarioId: funcionarioIdVal ? Number(funcionarioIdVal) : null,
        responsavel: (document.getElementById('orc-responsavel')?.value || '').trim(),
        valorMaoDeObraFuncionario: Math.max(0, parseFloat(document.getElementById('orc-func-mao-obra')?.value || '0') || 0),
        pago: Boolean(document.getElementById('orc-pago')?.checked),
        formaPagamentoRecebida: document.getElementById('orc-pago')?.checked ? (document.getElementById('orc-forma-pago')?.value || 'DINHEIRO') : null,
        dataEntrada: document.getElementById('orc-data-entrada')?.value || null,
        dataRetirada: document.getElementById('orc-data-retirada')?.value || null,
        itens: itens,
        servicosTerceiros: servicosTerceiros,
        materialUsado: materialUsado,
        maoDeObra: maoDeObra,
        totalGeral: totalGeral,
        formaPagamento: formasPagamento.join(', '),
        validadeDias: parseInt(document.getElementById('orc-validade')?.value || '30', 10) || 30,
        status: document.getElementById('orc-status')?.value || 'PENDENTE',
        observacoes: (document.getElementById('orc-observacoes')?.value || '').trim()
    };
}

async function handleSaveOrcamento(e) {
    e.preventDefault();
    const dados = coletarDadosFormularioOrcamento();
    if (!dados.clienteNome) {
        showToast('Informe o nome do cliente.', 'error');
        return;
    }

    const isUpdate = Boolean(dados.id);
    const url = isUpdate ? `${API_URL}/api/orcamentos/${dados.id}` : `${API_URL}/api/orcamentos`;
    const method = isUpdate ? 'PUT' : 'POST';

    const btn = document.getElementById('btn-orc-salvar');
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Salvando...';
    }

    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(dados)
        });
        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Erro ao salvar orçamento / O.S.');
        }

        activeOrcamentoId = respData.id;
        showToast(`O.S. / Orçamento Nº ${formatNumeroOrcamento(respData.numero)} salvo com sucesso!`, 'success');
        await Promise.all([fetchCustomersData(), loadOrcamentos()]);
    } catch (err) {
        showToast(err.message || 'Não foi possível salvar o orçamento.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = origHtml;
        }
    }
}

async function registrarPagamentoOsAtual() {
    if (!activeOrcamentoId) {
        showToast('Salve a O.S. antes de registrar o pagamento.', 'info');
        return;
    }
    const forma = document.getElementById('orc-forma-pago')?.value || 'DINHEIRO';
    await darBaixaOsNoFinanceiro(activeOrcamentoId, forma);
}

async function darBaixaOsNoFinanceiro(orcId, formaPadrao = 'DINHEIRO') {
    const orc = orcamentosList.find((o) => String(o.id) === String(orcId));
    const numFmt = formatNumeroOrcamento(orc ? orc.numero : orcId);
    const totalFmt = formatMoney(Number(orc?.totalGeral || 0));

    let formaSelecionada = formaPadrao;
    if (!document.getElementById('orc-pago')?.checked || String(activeOrcamentoId) !== String(orcId)) {
        const resposta = prompt(
            `Confirmar pagamento da O.S. Nº ${numFmt} (${totalFmt})?\nInforme a forma (DINHEIRO, PIX, CREDITO ou DEBITO):`,
            formaPadrao
        );
        if (resposta === null) return;
        formaSelecionada = (resposta || formaPadrao).trim().toUpperCase();
    } else if (!confirm(`Confirmar pagamento da O.S. Nº ${numFmt} (${totalFmt}) via ${getPaymentMethodName(formaSelecionada)}?`)) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/orcamentos/${orcId}/registrar-pagamento`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ formaPagamento: formaSelecionada })
        });
        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Erro ao registrar pagamento da O.S.');
        }

        showToast(`O.S. Nº ${numFmt} marcada como PAGA!`, 'success');
        await Promise.all([fetchCustomersData(), loadOrcamentos()]);
        if (currentMainTab === 'financeiro') {
            renderFinanceiroDashboard();
        }
    } catch (err) {
        showToast(err.message || 'Não foi possível registrar o pagamento da O.S.', 'error');
    }
}

async function lancarOrcamentoNoFinanceiro() {
    if (!activeOrcamentoId) {
        showToast('Salve o orçamento/O.S. antes de lançar no financeiro.', 'info');
        return;
    }
    const numFmt = formatNumeroOrcamento(document.getElementById('orc-numero')?.value);
    const totalText = document.getElementById('orc-total-geral')?.textContent || 'R$ 0,00';
    if (!confirm(`Lançar o valor de ${totalText} da O.S. Nº ${numFmt} na conta financeira do cliente?`)) {
        return;
    }

    const btn = document.getElementById('btn-orc-financeiro');
    const origHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Lançando...';
    }

    try {
        const response = await fetch(`${API_URL}/api/orcamentos/${activeOrcamentoId}/lancar-financeiro`, {
            method: 'POST',
            credentials: 'same-origin'
        });
        const respData = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(respData.message || 'Não foi possível lançar a O.S. no financeiro.');
        }

        showToast(`O.S. Nº ${numFmt} lançada no financeiro de ${respData.clienteNome || 'cliente'}!`, 'success');
        await Promise.all([fetchCustomersData(), loadOrcamentos()]);
    } catch (err) {
        showToast(err.message || 'Erro ao lançar no financeiro.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = origHtml;
        }
    }
}

async function excluirOrcamentoAtual() {
    if (!activeOrcamentoId) return;
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem excluir orçamentos.', 'error');
        return;
    }
    const numFmt = formatNumeroOrcamento(document.getElementById('orc-numero')?.value);
    if (!confirm(`Deseja realmente excluir o Orçamento / O.S. Nº ${numFmt}?`)) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/orcamentos/${activeOrcamentoId}`, {
            method: 'DELETE',
            credentials: 'same-origin'
        });
        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            throw new Error(err.message || 'Erro ao excluir orçamento.');
        }
        showToast(`Orçamento Nº ${numFmt} excluído.`, 'info');
        activeOrcamentoId = null;
        await loadOrcamentos();
        await novoOrcamento();
    } catch (err) {
        showToast(err.message || 'Não foi possível excluir o orçamento.', 'error');
    }
}

function formatarFormasPagamentoTexto(formaStr) {
    if (!formaStr) return '';
    const map = { CREDITO: 'Crédito', DEBITO: 'Débito', DINHEIRO: 'Dinheiro', PIX: 'Pix' };
    return formaStr
        .split(',')
        .map((s) => map[s.trim().toUpperCase()] || s.trim())
        .filter(Boolean)
        .join(' / ');
}

function enviarOrcamentoWhatsApp() {
    const dados = coletarDadosFormularioOrcamento();
    if (!dados.clienteNome) {
        showToast('Informe o nome do cliente antes de enviar no WhatsApp.', 'error');
        document.getElementById('orc-cliente-nome')?.focus();
        return;
    }

    const cleanPhone = (dados.clienteTelefone || '').replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
        showToast('Informe um telefone/WhatsApp válido com DDD.', 'error');
        document.getElementById('orc-cliente-telefone')?.focus();
        return;
    }
    const formattedPhone = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;

    const storeName = (storeConfig && storeConfig.nomeLoja && storeConfig.nomeLoja.trim())
        ? storeConfig.nomeLoja.trim()
        : 'SIM CAR RISCOS E MOSSAS';
    const numFmt = formatNumeroOrcamento(dados.numero);

    let msg = `🚗 *${storeName}*\n`;
    msg += `CNPJ: ${EMPRESA_CNPJ_PADRAO} | Tel/WhatsApp: ${EMPRESA_WHATSAPP_PADRAO}\n\n`;
    msg += `📋 *ORÇAMENTO / O.S. Nº ${numFmt}*\n`;
    msg += `Olá, *${dados.clienteNome}*! Segue o detalhamento do seu atendimento:\n\n`;

    if (dados.veiculo || dados.placa || dados.cor || dados.anoFabricacao) {
        msg += `🚘 *DADOS DO VEÍCULO:*\n`;
        if (dados.veiculo) msg += `• Veículo: *${dados.veiculo}*\n`;
        const detalhes = [
            dados.placa ? `Placa: ${dados.placa}` : '',
            dados.cor ? `Cor: ${dados.cor}` : '',
            dados.anoFabricacao ? `Ano: ${dados.anoFabricacao}` : '',
            dados.quilometragem ? `KM: ${dados.quilometragem}` : ''
        ].filter(Boolean).join(' | ');
        if (detalhes) msg += `• ${detalhes}\n`;
        if (dados.dataEntrada) msg += `• Entrada: ${formatDateBr(dados.dataEntrada)}\n`;
        if (dados.dataRetirada) msg += `• Previsão de Retirada: ${formatDateBr(dados.dataRetirada)}\n`;
        msg += `\n`;
    }

    if (dados.itens.length > 0) {
        msg += `🔧 *SERVIÇOS A EXECUTAR:*\n`;
        dados.itens.forEach((item, idx) => {
            msg += `${idx + 1}. ${item.descricao}: *${formatMoney(item.valor)}*\n`;
        });
        msg += `\n`;
    }

    if (dados.servicosTerceiros > 0 || dados.materialUsado > 0 || dados.maoDeObra > 0) {
        msg += `📌 *DETALHAMENTO DE VALORES:*\n`;
        if (dados.servicosTerceiros > 0) msg += `• Serviços Terceiros: ${formatMoney(dados.servicosTerceiros)}\n`;
        if (dados.materialUsado > 0) msg += `• Material Usado: ${formatMoney(dados.materialUsado)}\n`;
        if (dados.maoDeObra > 0) msg += `• Mão de Obra: ${formatMoney(dados.maoDeObra)}\n`;
        msg += `\n`;
    }

    msg += `💰 *TOTAL GERAL: ${formatMoney(dados.totalGeral)}*\n`;

    const formasFmt = formatarFormasPagamentoTexto(dados.formaPagamento);
    if (formasFmt) {
        msg += `💳 *Forma de Pagamento:* ${formasFmt}\n`;
    }

    if (storeConfig && storeConfig.chavePix && storeConfig.chavePix.trim()) {
        let pixLine = `🔑 *Chave PIX:* ${storeConfig.chavePix.trim()}`;
        if (storeConfig.beneficiarioPix && storeConfig.beneficiarioPix.trim()) {
            pixLine += ` (${storeConfig.beneficiarioPix.trim()})`;
        }
        msg += `${pixLine}\n`;
    }

    if (dados.observacoes) {
        msg += `📝 *Obs.:* ${dados.observacoes}\n`;
    }

    msg += `\n⏳ _Orçamento válido por ${dados.validadeDias} dias._\n`;
    msg += `Qualquer dúvida ou para autorizar o serviço, estamos à disposição! 🙏`;

    pendingWhatsAppUrl = `https://api.whatsapp.com/send?phone=${formattedPhone}&text=${encodeURIComponent(msg)}`;
    document.getElementById('wa-preview-name').innerText = dados.clienteNome;
    document.getElementById('wa-preview-text').innerText = msg;
    document.getElementById('modal-whatsapp').classList.remove('hidden');
}

function imprimirOrcamento() {
    const dados = coletarDadosFormularioOrcamento();
    const printArea = document.getElementById('orcamento-print-area');
    if (!printArea) return;

    const numFmt = formatNumeroOrcamento(dados.numero);
    const totalLinhas = Math.max(14, dados.itens.length);
    let linhasHtml = '';
    for (let i = 0; i < totalLinhas; i++) {
        const item = dados.itens[i];
        linhasHtml += `
            <tr>
                <td style="border: 1px solid #000; padding: 4px 8px; height: 22px;">${item ? escapeHtml(item.descricao) : '&nbsp;'}</td>
                <td style="border: 1px solid #000; padding: 4px 8px; text-align: right; width: 130px; font-weight: bold;">
                    ${item ? formatMoney(item.valor) : '&nbsp;'}
                </td>
            </tr>`;
    }

    const formasSet = new Set(
        String(dados.formaPagamento || '')
            .toUpperCase()
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
    );
    const mark = (key) => (formasSet.has(key) ? '☑' : '☐');

    printArea.innerHTML = `
        <div style="border: 2px solid #000; padding: 16px 20px; background: #fff;">
            <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 10px;">
                <img src="images/logo-simcar.png" alt="SIM CAR RISCOS E MOSSAS" style="max-width: 440px; width: 100%; height: auto; margin: 0 auto; display: block;">
                <div style="font-size: 10px; font-weight: bold; margin-top: 4px;">
                    CNPJ: ${EMPRESA_CNPJ_PADRAO} &nbsp;|&nbsp; TEL / WHATSAPP: ${EMPRESA_WHATSAPP_PADRAO}
                </div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
                <span style="border: 1px solid #000; padding: 2px 8px; font-size: 10px; font-weight: bold;">1ª VIA - CLIENTE</span>
                <div style="font-size: 15px; font-weight: 900;">
                    ORÇAMENTO / O.S. Nº: <span style="border-bottom: 2px solid #000; padding: 0 14px;">${numFmt}</span>
                </div>
            </div>

            <div style="font-size: 11px; line-height: 1.9; margin-bottom: 10px;">
                <div style="display: flex; gap: 12px;">
                    <div style="flex: 2; border-bottom: 1px solid #000;"><strong>CLIENTE:</strong> ${escapeHtml(dados.clienteNome || '')}</div>
                    <div style="flex: 1; border-bottom: 1px solid #000;"><strong>TEL:</strong> ${escapeHtml(dados.clienteTelefone || '')}</div>
                </div>
                <div style="border-bottom: 1px solid #000;"><strong>ENDEREÇO:</strong> ${escapeHtml(dados.clienteEndereco || '')}</div>
                <div style="display: flex; gap: 12px;">
                    <div style="flex: 2; border-bottom: 1px solid #000;"><strong>VEÍCULO:</strong> ${escapeHtml(dados.veiculo || '')}</div>
                    <div style="flex: 1; border-bottom: 1px solid #000;"><strong>PLACA:</strong> ${escapeHtml(dados.placa || '')}</div>
                    <div style="flex: 1; border-bottom: 1px solid #000;"><strong>COR:</strong> ${escapeHtml(dados.cor || '')}</div>
                </div>
                <div style="display: flex; gap: 12px;">
                    <div style="flex: 1; border-bottom: 1px solid #000;"><strong>ANO / KM:</strong> ${escapeHtml([dados.anoFabricacao, dados.quilometragem ? dados.quilometragem + ' km' : ''].filter(Boolean).join(' • '))}</div>
                    <div style="flex: 1; border-bottom: 1px solid #000;"><strong>ENTRADA DO VEÍCULO:</strong> ${dados.dataEntrada ? formatDateBr(dados.dataEntrada) : '____/____/______'}</div>
                    <div style="flex: 1; border-bottom: 1px solid #000;"><strong>RETIRADA DO VEÍCULO:</strong> ${dados.dataRetirada ? formatDateBr(dados.dataRetirada) : '____/____/______'}</div>
                </div>
                ${dados.responsavel ? `<div style="border-bottom: 1px solid #000;"><strong>TÉCNICO RESPONSÁVEL:</strong> ${escapeHtml(dados.responsavel)}</div>` : ''}
            </div>

            <table style="width: 100%; border-collapse: collapse; margin-bottom: 14px; font-size: 11px;">
                <thead>
                    <tr style="background: #e2e8f0;">
                        <th style="border: 1px solid #000; padding: 5px 8px; text-align: center; font-weight: 900;">SERVIÇO A EXECUTAR</th>
                        <th style="border: 1px solid #000; padding: 5px 8px; text-align: center; font-weight: 900; width: 130px;">VALOR R$</th>
                    </tr>
                </thead>
                <tbody>${linhasHtml}</tbody>
            </table>

            <div style="display: flex; gap: 16px; align-items: stretch; margin-bottom: 12px;">
                <div style="flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                    <div>
                        <div style="font-size: 10px; margin-bottom: 6px;">Autorizo a execução dos serviços acima</div>
                        <div style="font-weight: 900; font-size: 11px; text-align: center; margin-bottom: 4px;">FORMA DE PAGAMENTO:</div>
                        <div style="display: flex; justify-content: center; gap: 10px; font-size: 10px; font-weight: bold;">
                            <span>${mark('CREDITO')} CRÉDITO</span>
                            <span>${mark('DEBITO')} DÉBITO</span>
                            <span>${mark('DINHEIRO')} DINHEIRO</span>
                            <span>${mark('PIX')} PIX</span>
                        </div>
                        ${dados.observacoes ? `<div style="margin-top: 8px; font-size: 10px;"><strong>OBS.:</strong> ${escapeHtml(dados.observacoes)}</div>` : ''}
                    </div>
                    <div style="text-align: center; margin-top: 28px;">
                        <div style="border-top: 1px solid #000; width: 85%; margin: 0 auto; padding-top: 3px; font-size: 10px; font-weight: bold;">
                            ASSINATURA DO CLIENTE
                        </div>
                    </div>
                </div>

                <div style="width: 260px;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 11px;">
                        <tr>
                            <td style="border: 1px solid #000; padding: 5px 8px; font-weight: bold;">SERVIÇOS TERCEIROS</td>
                            <td style="border: 1px solid #000; padding: 5px 8px; text-align: right; font-weight: bold;">${formatMoney(dados.servicosTerceiros)}</td>
                        </tr>
                        <tr>
                            <td style="border: 1px solid #000; padding: 5px 8px; font-weight: bold;">MATERIAL USADO</td>
                            <td style="border: 1px solid #000; padding: 5px 8px; text-align: right; font-weight: bold;">${formatMoney(dados.materialUsado)}</td>
                        </tr>
                        <tr>
                            <td style="border: 1px solid #000; padding: 5px 8px; font-weight: bold;">MÃO DE OBRA</td>
                            <td style="border: 1px solid #000; padding: 5px 8px; text-align: right; font-weight: bold;">${formatMoney(dados.maoDeObra)}</td>
                        </tr>
                        <tr style="background: #f1f5f9;">
                            <td style="border: 1px solid #000; padding: 6px 8px; font-weight: 900;">TOTAL GERAL</td>
                            <td style="border: 1px solid #000; padding: 6px 8px; text-align: right; font-weight: 900; font-size: 13px;">${formatMoney(dados.totalGeral)}</td>
                        </tr>
                    </table>
                </div>
            </div>

            <div style="border-top: 1px dashed #000; padding-top: 8px; margin-top: 8px; display: flex; justify-content: space-between; font-size: 11px;">
                <div><strong>Cliente:</strong> ${escapeHtml(dados.clienteNome || '________________________________________')}</div>
                <div><strong>Nº: ${numFmt}</strong></div>
            </div>

            <div style="text-align: center; font-weight: 900; font-size: 11px; margin-top: 8px;">
                ORÇAMENTO VÁLIDO POR ${dados.validadeDias} DIAS
            </div>
            <div style="text-align: right; font-size: 9px; font-weight: bold; margin-top: 4px;">
                SIM CAR RISCOS E MOSSAS &nbsp; ${EMPRESA_WHATSAPP_PADRAO}
            </div>
        </div>`;

    window.print();
}
