const API_URL = '';

// GLOBAL APP STATE
let customers = [];
let activeCustomerId = null;
let pendingWhatsAppUrl = '';
let currentUserIsAdmin = false;
let storeConfig = {
    chavePix: '',
    beneficiarioPix: '',
    nomeLoja: 'SIM CAR RISCOS E MOSSAS'
};

// FORMAS DE PAGAMENTO (PIX, TICKET, DINHEIRO)
let currentQuickPaymentMethod = 'DINHEIRO';
let currentModalPaymentMethod = 'DINHEIRO';

function getPaymentMethodName(method) {
    if (!method) return 'Dinheiro';
    const m = String(method).toUpperCase();
    if (m === 'PIX') return 'Pix';
    if (m === 'TICKET') return 'Ticket';
    return 'Dinheiro';
}

function getPaymentMethodLabel(method) {
    if (!method) return null;
    const m = String(method).toUpperCase();
    if (m === 'PIX') {
        return { label: 'Pix', icon: 'fa-brands fa-pix', cls: 'bg-teal-50 text-teal-700 border-teal-200' };
    }
    if (m === 'TICKET') {
        return { label: 'Ticket', icon: 'fa-solid fa-ticket', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
    }
    if (m === 'DINHEIRO') {
        return { label: 'Dinheiro', icon: 'fa-solid fa-money-bill-wave', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    }
    return { label: method, icon: 'fa-solid fa-receipt', cls: 'bg-slate-50 text-slate-700 border-slate-200' };
}

function setQuickPaymentMethod(method) {
    currentQuickPaymentMethod = method;
    const btnDinheiro = document.getElementById('quick-method-dinheiro');
    const btnPix = document.getElementById('quick-method-pix');
    const btnTicket = document.getElementById('quick-method-ticket');

    const activeCls = 'py-1 px-1.5 rounded-lg bg-white text-emerald-900 shadow-2xs font-extrabold flex items-center justify-center gap-1 transition';
    const inactiveCls = 'py-1 px-1.5 rounded-lg text-emerald-700 hover:bg-emerald-200/60 font-semibold flex items-center justify-center gap-1 transition';

    if (btnDinheiro) btnDinheiro.className = method === 'DINHEIRO' ? activeCls : inactiveCls;
    if (btnPix) btnPix.className = method === 'PIX' ? activeCls : inactiveCls;
    if (btnTicket) btnTicket.className = method === 'TICKET' ? activeCls : inactiveCls;

    // Sincroniza também a seleção do modal caso seja aberto
    setModalPaymentMethod(method);
}

function setModalPaymentMethod(method) {
    currentModalPaymentMethod = method;
    const inputHidden = document.getElementById('modal-input-payment-method');
    if (inputHidden) inputHidden.value = method;

    const optDinheiro = document.getElementById('modal-pay-opt-dinheiro');
    const optPix = document.getElementById('modal-pay-opt-pix');
    const optTicket = document.getElementById('modal-pay-opt-ticket');

    const activeCls = 'p-2.5 rounded-xl border-2 border-emerald-500 bg-emerald-50/70 text-emerald-800 flex flex-col items-center justify-center gap-1 cursor-pointer transition select-none shadow-xs font-bold text-xs ring-2 ring-emerald-500/20';
    const inactiveCls = 'p-2.5 rounded-xl border-2 border-slate-200 bg-white text-slate-700 flex flex-col items-center justify-center gap-1 cursor-pointer transition select-none font-bold text-xs hover:border-slate-300';

    if (optDinheiro) optDinheiro.className = method === 'DINHEIRO' ? activeCls : inactiveCls;
    if (optPix) optPix.className = method === 'PIX' ? activeCls : inactiveCls;
    if (optTicket) optTicket.className = method === 'TICKET' ? activeCls : inactiveCls;
}

// DATA DE COMPRA RÁPIDA (PERMITE LANÇAR COMPRAS DE MESES PASSADOS)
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
    showToast('Data de compra rápida redefinida para Hoje.', 'info');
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
    } else if (preset === 'last-month-mid') {
        now.setDate(1); // evitar overflow de dias
        now.setMonth(now.getMonth() - 1);
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        input.value = `${y}-${m}-15`;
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
};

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

            if (currentUserIsAdmin) {
                if (newUserBtn) {
                    newUserBtn.classList.remove('hidden');
                    newUserBtn.classList.add('flex');
                }
                if (pixBtn) {
                    pixBtn.classList.remove('hidden');
                    pixBtn.classList.add('flex');
                }
                if (tabUsersBtn) {
                    tabUsersBtn.classList.remove('hidden');
                    tabUsersBtn.classList.add('flex');
                }
                if (btnDeleteCustomer) btnDeleteCustomer.classList.remove('hidden');
            } else {
                if (newUserBtn) newUserBtn.classList.add('hidden');
                if (pixBtn) pixBtn.classList.add('hidden');
                if (backupBtn) backupBtn.classList.add('hidden');
                if (tabUsersBtn) tabUsersBtn.classList.add('hidden');
                if (btnDeleteCustomer) btnDeleteCustomer.classList.add('hidden');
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
                const data = await response.json();
                storeConfig = data;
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

function loadStoredData() {
    loadPixConfig();
    fetch(`${API_URL}/api/clientes`)
        .then(async (response) => {
            if (!response.ok) {
                if (response.status === 401) {
                    throw new Error('AUTH_REQUIRED');
                }
                throw new Error('Não foi possível carregar os clientes.');
            }
            const data = await response.json();
            customers = Array.isArray(data) ? data.map(normalizeCustomer) : [];
            renderCustomerList();
            updateGlobalStats();

            if (customers.length > 0) {
                selectCustomer(customers[0].id);
            }

            // Notificação se houver contas vencendo ou vencidas
            const pendingDueCount = customers.filter(c => {
                const bal = calculateBalance(c);
                if (bal <= 0) return false;
                const info = getDueDateInfo(c, bal);
                return info.statusType === 'overdue' || info.statusType === 'today' || info.statusType === 'soon';
            }).length;

            if (pendingDueCount > 0) {
                setTimeout(() => {
                    showToast(`Atenção: ${pendingDueCount} cliente(s) com pagamento vencendo ou vencido!`, 'warning');
                }, 600);
            }
        })
        .catch((error) => {
            console.error(error);
            if (error.message === 'AUTH_REQUIRED') {
                window.location.replace('login.html');
                return;
            }
            showToast('Erro ao buscar clientes da API.', 'error');
            customers = [];
            renderCustomerList();
            updateGlobalStats();
        });
}

function saveData() {
}

// CALCULATE CUSTOMER BALANCE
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
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(amount);
}

// FORMAT DATE SHORT BR
function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

// DUE DATE CALCULATION & STATUS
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

        // Data de vencimento do dia configurado no mês corrente
        const daysInCurMonth = new Date(curYear, curMonth + 1, 0).getDate();
        const validDayThisMonth = Math.min(day, daysInCurMonth);
        const thisMonthDueDate = new Date(curYear, curMonth, validDayThisMonth, 23, 59, 59, 999);

        let targetMonth = curMonth;
        let targetYear = curYear;

        if (curDay > day) {
            // O dia deste mês já passou (ex: hoje é dia 15 e o dia de pagamento é dia 10).
            // Se o saldo for 0 ou se o cliente só comprou DEPOIS do dia 10 (ou se todas as compras anteriores a dia 10 já foram pagas),
            // a compra atual só vencerá no dia 10 do PRÓXIMO mês!
            if (balance <= 0) {
                targetMonth = curMonth + 1;
            } else if (customer.history && customer.history.length > 0) {
                let debtUpToThisDueDate = 0;
                let totalPayments = 0;
                customer.history.forEach(trans => {
                    const tDate = new Date(trans.date);
                    if (trans.type === 'DEBT' && tDate <= thisMonthDueDate) {
                        debtUpToThisDueDate += Number(trans.amount || 0);
                    } else if (trans.type === 'PAYMENT') {
                        totalPayments += Number(trans.amount || 0);
                    }
                });
                const unpaidPastDebt = Math.max(0, debtUpToThisDueDate - totalPayments);
                if (unpaidPastDebt <= 0.009) {
                    // Sem débitos pendentes até o dia 10 deste mês -> esta conta vence no próximo mês!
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
            // Se hoje ainda não chegou o dia do vencimento deste mês, verificar se há dívida NÃO paga do mês passado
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
            customer.history.forEach(trans => {
                const tDate = new Date(trans.date);
                if (trans.type === 'DEBT' && tDate <= prevMonthDueDate) {
                    debtUpToPrevDue += Number(trans.amount || 0);
                } else if (trans.type === 'PAYMENT') {
                    totalPayments += Number(trans.amount || 0);
                }
            });
            const unpaidFromPrev = Math.max(0, debtUpToPrevDue - totalPayments);
            if (unpaidFromPrev > 0.009) {
                // Tem débito pendente do mês anterior que já venceu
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
            statusLabel: 'Conta quitada',
            statusType: 'paid',
            diffDays: diffDays
        };
    }

    if (diffDays < 0) {
        const overdueDays = Math.abs(diffDays);
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: `Vencido há ${overdueDays} dia${overdueDays > 1 ? 's' : ''}`,
            statusType: 'overdue',
            diffDays: diffDays
        };
    } else if (diffDays === 0) {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: 'Vence HOJE!',
            statusType: 'today',
            diffDays: 0
        };
    } else if (diffDays <= 3) {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: `Vence em ${diffDays} dia${diffDays > 1 ? 's' : ''}`,
            statusType: 'soon',
            diffDays: diffDays
        };
    } else {
        return {
            hasDueDate: true,
            dateLabel: dateLabel,
            statusLabel: `Vence em ${diffDays} dias`,
            statusType: 'ok',
            diffDays: diffDays
        };
    }
}

// RENDER CUSTOMER LIST
function renderCustomerList(filterText = '') {
    const listEl = document.getElementById('customer-list');
    listEl.innerHTML = '';

    const filtered = customers.filter(c =>
        c.name.toLowerCase().includes(filterText.toLowerCase()) ||
        c.phone.includes(filterText)
    );

    document.getElementById('customer-count').innerText = `${filtered.length} de ${customers.length}`;

    if (filtered.length === 0) {
        listEl.innerHTML = `
            <div class="p-6 text-center text-slate-400 text-sm">
                Nenhum cliente encontrado.
            </div>
        `;
        return;
    }

    filtered.forEach(customer => {
        const balance = calculateBalance(customer);
        const isSelected = customer.id === activeCustomerId;

        const card = document.createElement('div');
        card.className = `p-3.5 hover:bg-slate-50 transition cursor-pointer flex items-center justify-between border-l-4 ${isSelected ? 'bg-emerald-50/60 border-emerald-500' : 'border-transparent'
            }`;
        card.onclick = () => selectCustomer(customer.id);

        const initials = customer.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();

        const limit = Number(customer.limit || 0);
        const isLimitReached = limit > 0 && balance >= limit;
        const dueInfo = getDueDateInfo(customer, balance);

        let dueBadgeHtml = '';
        if (dueInfo.hasDueDate && balance > 0) {
            if (dueInfo.statusType === 'overdue') {
                dueBadgeHtml = `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded border border-rose-200 mt-1"><i class="fa-regular fa-calendar-xmark"></i> ${dueInfo.statusLabel}</span>`;
            } else if (dueInfo.statusType === 'today') {
                dueBadgeHtml = `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded border border-amber-300 mt-1 animate-pulse"><i class="fa-solid fa-clock"></i> ${dueInfo.statusLabel}</span>`;
            } else if (dueInfo.statusType === 'soon') {
                dueBadgeHtml = `<span class="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 mt-1"><i class="fa-regular fa-calendar-check"></i> ${dueInfo.statusLabel}</span>`;
            } else if (dueInfo.statusType === 'ok') {
                dueBadgeHtml = `<span class="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 mt-1"><i class="fa-regular fa-calendar"></i> Vence: ${dueInfo.dateLabel}</span>`;
            }
        }

        card.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-xl ${isLimitReached ? 'bg-red-200 text-red-800 ring-2 ring-red-400' : (dueInfo.statusType === 'overdue' ? 'bg-rose-200 text-rose-800 ring-2 ring-rose-400' : (balance > 0 ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'))} font-bold text-xs flex items-center justify-center shrink-0">
                    ${initials}
                </div>
                <div>
                    <h4 class="font-bold text-slate-900 text-sm leading-tight flex items-center gap-1.5 flex-wrap">
                        ${customer.name}
                        ${isLimitReached ? '<span class="bg-rose-600 text-white text-[9px] px-1.5 py-0.5 rounded font-black tracking-wide">BLOQUEADO</span>' : ''}
                        ${dueInfo.statusType === 'overdue' && !isLimitReached ? '<span class="bg-rose-600 text-white text-[9px] px-1.5 py-0.5 rounded font-black tracking-wide">VENCIDO</span>' : ''}
                    </h4>
                    <span class="text-[11px] text-slate-400 font-medium">${customer.phone}</span>
                    ${limit > 0 ? `<span class="text-[10px] text-slate-500 block">Limite: ${formatMoney(limit)}</span>` : ''}
                    ${dueBadgeHtml ? `<div class="block">${dueBadgeHtml}</div>` : ''}
                </div>
            </div>
            <div class="text-right">
                <span class="font-extrabold text-sm ${balance > 0 ? 'text-rose-600' : 'text-emerald-600'} block">
                    ${formatMoney(balance)}
                </span>
                <span class="text-[10px] ${isLimitReached || dueInfo.statusType === 'overdue' ? 'text-rose-600 font-bold' : 'text-slate-400 font-semibold'} uppercase">
                    ${isLimitReached ? 'Limite estourado' : (balance > 0 ? (dueInfo.statusType === 'overdue' ? 'Conta vencida' : 'Em aberto') : 'Quitado')}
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

// NAVEGAÇÃO MOBILE: VOLTAR À LISTA DE CLIENTES
function scrollToCustomerList() {
    const searchEl = document.getElementById('search-input');
    if (searchEl) {
        searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        searchEl.focus();
    }
}

// SELECT CUSTOMER FOR DETAIL VIEW
function selectCustomer(id) {
    activeCustomerId = id;
    const customer = customers.find(c => c.id === id);

    if (!customer) return;

    renderCustomerList(document.getElementById('search-input').value);

    document.getElementById('empty-state').classList.add('hidden');
    const detailCard = document.getElementById('customer-detail-card');
    detailCard.classList.remove('hidden');
    detailCard.classList.add('flex');

    // Em telas mobile, rolar suavemente até o card de detalhes do cliente selecionado
    if (window.innerWidth < 1024) {
        setTimeout(() => {
            detailCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    }

    // Render Header Info
    const initials = customer.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('customer-avatar').innerText = initials;
    document.getElementById('customer-name').innerText = customer.name;
    document.getElementById('customer-phone').innerHTML = `<i class="fa-brands fa-whatsapp text-emerald-500 font-bold"></i> ${customer.phone}`;

    const balance = calculateBalance(customer);
    const balanceEl = document.getElementById('customer-balance');
    balanceEl.innerText = formatMoney(balance);
    if (balance > 0) {
        balanceEl.className = 'text-2xl font-black text-rose-600';
    } else {
        balanceEl.className = 'text-2xl font-black text-emerald-600';
    }

    // Atualizar estado dos botões de pagamento de acordo com o saldo devedor
    const btnPay10 = document.getElementById('btn-quick-pay-10');
    const btnPay20 = document.getElementById('btn-quick-pay-20');
    const btnPay50 = document.getElementById('btn-quick-pay-50');
    const btnPayTotal = document.getElementById('btn-quick-pay-total');
    const btnCustomPay = document.getElementById('btn-custom-pay');
    const payBadge = document.getElementById('payment-badge-status');

    if (balance <= 0) {
        if (btnPay10) btnPay10.disabled = true;
        if (btnPay20) btnPay20.disabled = true;
        if (btnPay50) btnPay50.disabled = true;
        if (btnPayTotal) btnPayTotal.disabled = true;
        if (btnCustomPay) btnCustomPay.disabled = true;
        if (payBadge) {
            payBadge.innerText = 'Conta Quitada';
            payBadge.className = 'text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-bold';
        }
    } else {
        if (btnPay10) btnPay10.disabled = balance < 10;
        if (btnPay20) btnPay20.disabled = balance < 20;
        if (btnPay50) btnPay50.disabled = balance < 50;
        if (btnPayTotal) btnPayTotal.disabled = false;
        if (btnCustomPay) btnCustomPay.disabled = false;
        if (payBadge) {
            payBadge.innerText = 'Diminui Conta';
            payBadge.className = 'text-[10px] bg-emerald-200/60 text-emerald-800 px-2 py-0.5 rounded-full font-bold';
        }
    }

    // Exibir Data de Pagamento e Status
    const dueInfo = getDueDateInfo(customer, balance);
    const dueDateBadgeEl = document.getElementById('customer-due-date-badge');
    const dueStatusBadgeEl = document.getElementById('customer-due-status-badge');

    if (dueInfo.hasDueDate) {
        dueDateBadgeEl.innerText = dueInfo.dateLabel;
        dueStatusBadgeEl.innerText = dueInfo.statusLabel;
        if (dueInfo.statusType === 'overdue') {
            dueDateBadgeEl.className = 'text-sm font-extrabold text-rose-600 block';
            dueStatusBadgeEl.className = 'text-[11px] font-bold text-rose-600 block';
        } else if (dueInfo.statusType === 'today') {
            dueDateBadgeEl.className = 'text-sm font-extrabold text-amber-700 block';
            dueStatusBadgeEl.className = 'text-[11px] font-extrabold text-amber-600 block';
        } else if (dueInfo.statusType === 'soon') {
            dueDateBadgeEl.className = 'text-sm font-extrabold text-amber-700 block';
            dueStatusBadgeEl.className = 'text-[11px] font-bold text-amber-600 block';
        } else if (dueInfo.statusType === 'paid') {
            dueDateBadgeEl.className = 'text-sm font-extrabold text-slate-700 block';
            dueStatusBadgeEl.className = 'text-[11px] font-semibold text-emerald-600 block';
        } else {
            dueDateBadgeEl.className = 'text-sm font-extrabold text-slate-700 block';
            dueStatusBadgeEl.className = 'text-[11px] font-medium text-slate-500 block';
        }
    } else {
        dueDateBadgeEl.innerText = 'Não definida';
        dueDateBadgeEl.className = 'text-sm font-extrabold text-slate-700 block';
        dueStatusBadgeEl.innerText = 'A combinar';
        dueStatusBadgeEl.className = 'text-[11px] font-semibold text-slate-400 block';
    }

    // Exibir Limite e Crédito Disponível
    const limit = Number(customer.limit || 0);
    const limitBadgeEl = document.getElementById('customer-credit-limit-badge');
    const availBadgeEl = document.getElementById('customer-credit-available-badge');

    if (limit > 0) {
        limitBadgeEl.innerText = formatMoney(limit);
        const available = limit - balance;
        if (available <= 0) {
            availBadgeEl.innerText = 'Limite Esgotado (R$ 0,00)';
            availBadgeEl.className = 'text-[11px] font-bold text-rose-600 block';
        } else {
            availBadgeEl.innerText = `Disponível: ${formatMoney(available)}`;
            availBadgeEl.className = 'text-[11px] font-semibold text-emerald-600 block';
        }
    } else {
        limitBadgeEl.innerText = 'Sem Limite (Livre)';
        availBadgeEl.innerText = 'Crédito Ilimitado';
        availBadgeEl.className = 'text-[11px] font-medium text-slate-400 block';
    }

    // Render History
    renderTransactionHistory(customer);

    // Render Extrato Mensal & Saldos Pendentes por Mês
    renderMonthlyBreakdown(customer);

    // Atualiza estatísticas globais
    updateGlobalStats();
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
                Nenhum lançamento registrado para este cliente ainda.
            </div>
        `;
        return;
    }

    // Sort newest first
    const sorted = [...history].sort((a, b) => new Date(b.date) - new Date(a.date));

    sorted.forEach(trans => {
        const isDebt = trans.type === 'DEBT';
        const item = document.createElement('div');
        item.className = `p-3 rounded-xl border flex items-center justify-between ${isDebt ? 'bg-rose-50/40 border-rose-100' : 'bg-emerald-50/40 border-emerald-100'
            }`;

        const methodBadge = (!isDebt && trans.paymentMethod)
            ? (() => {
                const info = getPaymentMethodLabel(trans.paymentMethod);
                return info ? `<span class="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${info.cls}"><i class="${info.icon}"></i> ${info.label}</span>` : '';
            })()
            : '';

        item.innerHTML = `
            <div class="flex items-center gap-3">
                <div class="w-8 h-8 rounded-lg ${isDebt ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'} flex items-center justify-center text-xs shrink-0">
                    <i class="fa-solid ${isDebt ? 'fa-cart-shopping' : 'fa-hand-holding-dollar'}"></i>
                </div>
                <div>
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <p class="font-bold text-slate-800 text-xs">${escapeHtml(trans.description || (isDebt ? 'Compra no Fiado' : 'Pagamento / Abatimento'))}</p>
                        ${methodBadge}
                    </div>
                    <span class="text-[10px] text-slate-400">${formatDate(trans.date)} • por <strong class="text-slate-600 font-semibold">${escapeHtml(trans.operator || 'Sistema')}</strong></span>
                </div>
            </div>
            <div class="text-right flex items-center gap-2">
                <span class="font-extrabold text-sm ${isDebt ? 'text-rose-600' : 'text-emerald-600'}">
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

// QUICK ADD TRANSACTION (THE 2-CLICK FEATURE)
function quickAddTransaction(type, amount) {
    if (!activeCustomerId) return;

    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) return;

    const currentBalance = calculateBalance(customer);

    // Validação de pagamento: não permitir se não houver débito ou se valor exceder o débito
    if (type === 'PAYMENT') {
        if (currentBalance <= 0) {
            showToast('Este cliente já está com a conta quitada! Não possui débitos pendentes.', 'info');
            return;
        }
        if (numAmount > currentBalance) {
            showToast(`O valor de ${formatMoney(numAmount)} ultrapassa o débito (${formatMoney(currentBalance)}). Use "Total" para quitar exatamente a conta.`, 'warning');
            return;
        }
    }

    const desc = type === 'DEBT'
        ? 'Compra rápida no caixa'
        : `Pagamento rápido (${getPaymentMethodName(currentQuickPaymentMethod)})`;

    const chosenDate = (type === 'DEBT' && currentQuickDebtDate) ? currentQuickDebtDate : getTodayIsoDate();
    const now = new Date();
    const timePart = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
    const customDateIso = `${chosenDate}T${timePart}`;

    const payload = {
        tipo: type,
        valor: numAmount,
        descricao: desc,
        formaPagamento: type === 'PAYMENT' ? currentQuickPaymentMethod : null,
        dataRegistro: customDateIso
    };

    // Validação prévia no frontend se limite for ultrapassado
    if (type === 'DEBT' && customer.limit > 0) {
        if (currentBalance + numAmount > customer.limit) {
            const disponivel = Math.max(0, customer.limit - currentBalance);
            showToast(`Compra bloqueada! Limite de ${formatMoney(customer.limit)} excedido. Disponível: ${formatMoney(disponivel)}`, 'error');
            return;
        }
    }

    fetch(`${API_URL}/api/clientes/${activeCustomerId}/transacoes`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Falha ao salvar transação rápida.');
            }
            const savedTransacao = await response.json();
            customer.history.push({
                id: String(savedTransacao.id),
                type: savedTransacao.tipo,
                amount: Number(savedTransacao.valor || numAmount),
                description: savedTransacao.descricao || desc,
                operator: savedTransacao.operador || 'Sistema',
                date: savedTransacao.dataRegistro || customDateIso,
                paymentMethod: savedTransacao.formaPagamento || (type === 'PAYMENT' ? currentQuickPaymentMethod : null)
            });

            selectCustomer(activeCustomerId);
            updateGlobalStats();
            const msg = type === 'DEBT'
                ? `+${formatMoney(numAmount)} adicionado na conta de ${customer.name}`
                : `-${formatMoney(numAmount)} recebido via ${getPaymentMethodName(currentQuickPaymentMethod)} de ${customer.name}`;
            showToast(msg, type === 'DEBT' ? 'warning' : 'success');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível registrar o lançamento rápido.', 'error');
        });
}

// QUICK PAY TOTAL BALANCE
function payTotalBalance() {
    if (!activeCustomerId) return;
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    const currentBalance = calculateBalance(customer);
    if (currentBalance <= 0) {
        showToast('Este cliente já está com a conta quitada!', 'info');
        return;
    }

    quickAddTransaction('PAYMENT', currentBalance);
}

// DELETE TRANSACTION (ADMIN ONLY)
function deleteTransaction(transId) {
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem excluir lançamentos do histórico.', 'error');
        return;
    }
    if (!activeCustomerId) return;
    if (!window.confirm('Excluir este lançamento do histórico financeiro?\nO saldo e extrato serão recalculados.')) return;

    fetch(`${API_URL}/api/clientes/transacoes/${transId}`, {
        method: 'DELETE'
    })
        .then(async (response) => {
            if (response.status === 403) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Apenas administradores podem excluir lançamentos.');
            }
            if (!response.ok) {
                throw new Error('Falha ao excluir transação.');
            }

            const customer = customers.find(c => c.id === activeCustomerId);
            if (customer) {
                customer.history = customer.history.filter(t => t.id !== String(transId));
            }
            selectCustomer(activeCustomerId);
            updateGlobalStats();
            showToast('Lançamento removido com sucesso.', 'info');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível remover a transação.', 'error');
        });
}

// GLOBAL STATS UPDATE & DUE ALERTS
function updateGlobalStats() {
    let totalReceber = 0;
    let devedoresCount = 0;
    const dueAlerts = [];

    customers.forEach(c => {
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

    document.getElementById('stat-total-receber').innerText = formatMoney(totalReceber);
    document.getElementById('stat-total-devedores').innerText = devedoresCount;

    document.getElementById('stat-total-receber-mobile').innerText = formatMoney(totalReceber);
    document.getElementById('stat-total-devedores-mobile').innerText = `${devedoresCount} clientes`;

    // Gerenciar container de notificações de vencimento
    const alertsContainer = document.getElementById('due-alerts-container');
    const alertsBadge = document.getElementById('due-alerts-badge');
    const alertsList = document.getElementById('due-alerts-list');

    if (dueAlerts.length > 0) {
        // Ordenar prioridade: overdue primeiro, depois today, depois soon
        const priorityOrder = { overdue: 1, today: 2, soon: 3 };
        dueAlerts.sort((a, b) => {
            const pA = priorityOrder[a.dueInfo.statusType] || 4;
            const pB = priorityOrder[b.dueInfo.statusType] || 4;
            if (pA !== pB) return pA - pB;
            return (a.dueInfo.diffDays || 0) - (b.dueInfo.diffDays || 0);
        });

        alertsBadge.innerText = `${dueAlerts.length} pendência${dueAlerts.length > 1 ? 's' : ''}`;
        const hasOverdue = dueAlerts.some(a => a.dueInfo.statusType === 'overdue');
        if (hasOverdue) {
            alertsBadge.className = 'bg-rose-600 text-white text-[10px] px-2 py-0.5 rounded-full font-extrabold';
        } else {
            alertsBadge.className = 'bg-amber-500 text-white text-[10px] px-2 py-0.5 rounded-full font-extrabold';
        }

        alertsList.innerHTML = '';
        dueAlerts.forEach(item => {
            const c = item.customer;
            const bal = item.balance;
            const info = item.dueInfo;
            const isOverdue = info.statusType === 'overdue';
            const isToday = info.statusType === 'today';

            const chip = document.createElement('button');
            chip.type = 'button';
            chip.onclick = () => selectCustomer(c.id);
            chip.className = `px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 transition active:scale-95 shadow-xs ${isOverdue
                    ? 'bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300'
                    : (isToday
                        ? 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 ring-2 ring-amber-400'
                        : 'bg-white hover:bg-amber-50 text-amber-900 border border-amber-200')
                }`;

            chip.innerHTML = `
                <i class="fa-solid ${isOverdue ? 'fa-triangle-exclamation text-rose-600' : 'fa-clock text-amber-600'}"></i>
                <span>${c.name}</span>
                <span class="font-extrabold opacity-90">(${formatMoney(bal)})</span>
                <span class="text-[10px] px-1.5 py-0.5 rounded-md font-extrabold ${isOverdue ? 'bg-rose-600 text-white' : (isToday ? 'bg-amber-600 text-white' : 'bg-amber-500 text-white')}">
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

// TRANSACTION MODAL (CUSTOM VALUE)
function openTransactionModal(type) {
    if (!activeCustomerId) return;
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    const currentBalance = calculateBalance(customer);

    if (type === 'PAYMENT' && currentBalance <= 0) {
        showToast('Este cliente já está com a conta quitada! Não há débitos pendentes.', 'info');
        return;
    }

    document.getElementById('transaction-type').value = type;
    const titleEl = document.getElementById('modal-transaction-title');
    const subtitleEl = document.getElementById('modal-transaction-subtitle');
    const btnSubmit = document.getElementById('btn-submit-trans');
    const amountInput = document.getElementById('input-trans-amount');
    const maxHintEl = document.getElementById('trans-max-hint');
    const helperEl = document.getElementById('trans-helper-text');

    amountInput.value = '';
    document.getElementById('input-trans-desc').value = '';

    const methodContainer = document.getElementById('payment-method-container');
    const dateInput = document.getElementById('input-trans-date');
    const dateLabel = document.getElementById('label-trans-date');
    const dateHint = document.getElementById('trans-date-hint');

    if (type === 'DEBT') {
        if (methodContainer) methodContainer.classList.add('hidden');
        titleEl.innerText = 'Lançar Compra no Fiado';
        if (subtitleEl) subtitleEl.classList.add('hidden');
        if (maxHintEl) maxHintEl.classList.add('hidden');
        amountInput.removeAttribute('max');
        amountInput.placeholder = '0,00';
        if (helperEl) {
            if (customer.limit > 0) {
                const disponivel = Math.max(0, customer.limit - currentBalance);
                helperEl.innerText = `Limite de crédito disponível: ${formatMoney(disponivel)}`;
            } else {
                helperEl.innerText = 'Cliente com crédito liberado sem limite.';
            }
        }
        if (dateLabel) dateLabel.innerText = 'Data da Compra *';
        if (dateHint) dateHint.innerText = 'Permite registrar compras de meses passados';
        if (dateInput) dateInput.value = currentQuickDebtDate || getTodayIsoDate();
        btnSubmit.className = 'w-1/2 bg-rose-600 hover:bg-rose-500 text-white font-bold py-2.5 rounded-xl text-sm transition shadow-md';
        btnSubmit.innerText = 'Confirmar Fiado';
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
            maxHintEl.innerText = `Máximo: ${formatMoney(currentBalance)}`;
            maxHintEl.classList.remove('hidden');
        }
        amountInput.max = currentBalance.toFixed(2);
        amountInput.placeholder = `Até ${currentBalance.toFixed(2)}`;
        if (helperEl) {
            helperEl.innerText = `Débito atual: ${formatMoney(currentBalance)}. Não é permitido acumular saldo positivo.`;
        }
        if (dateLabel) dateLabel.innerText = 'Data do Pagamento *';
        if (dateHint) dateHint.innerText = 'Data do pagamento realizado';
        if (dateInput) dateInput.value = getTodayIsoDate();
        btnSubmit.className = 'w-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 rounded-xl text-sm transition shadow-md';
        btnSubmit.innerText = 'Confirmar Pagamento';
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
        showToast('Selecione um cliente antes de registrar a transação.', 'error');
        return;
    }

    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    const currentBalance = calculateBalance(customer);

    if (type === 'DEBT' && customer.limit > 0) {
        if (currentBalance + amount > customer.limit) {
            const disponivel = Math.max(0, customer.limit - currentBalance);
            showToast(`Compra bloqueada! Limite de ${formatMoney(customer.limit)} excedido. Disponível: ${formatMoney(disponivel)}`, 'error');
            return;
        }
    }

    if (type === 'PAYMENT') {
        if (currentBalance <= 0) {
            showToast('Este cliente já está com a conta quitada! Não possui débitos pendentes.', 'error');
            return;
        }
        if (amount > currentBalance) {
            showToast(`O valor do pagamento (${formatMoney(amount)}) não pode ser superior ao saldo devedor (${formatMoney(currentBalance)}). Não é permitido acumular saldo positivo.`, 'error');
            return;
        }
    }

    const paymentMethod = type === 'PAYMENT'
        ? (document.getElementById('modal-input-payment-method')?.value || 'DINHEIRO')
        : null;

    const defaultDesc = type === 'DEBT'
        ? 'Compra no Fiado'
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
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Falha ao salvar transação.');
            }

            const savedTransacao = await response.json();
            if (customer) {
                customer.history.push({
                    id: String(savedTransacao.id),
                    type: savedTransacao.tipo,
                    amount: Number(savedTransacao.valor || 0),
                    description: savedTransacao.descricao || payload.descricao,
                    operator: savedTransacao.operador || 'Sistema',
                    date: savedTransacao.dataRegistro || customDateIso,
                    paymentMethod: savedTransacao.formaPagamento || paymentMethod
                });
            }

            selectCustomer(activeCustomerId);
            closeTransactionModal();
            saveData();
            showToast(type === 'DEBT' ? 'Fiado lançado no caixa!' : `Pagamento recebido via ${getPaymentMethodName(paymentMethod)}!`, 'success');
        })
        .catch((error) => {
            console.error(error);
            showToast(error.message || 'Não foi possível salvar a transação.', 'error');
        });
}

// AUXILIARES PARA CÁLCULO E ATALHOS DE VENCIMENTO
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

function handleCustomerDueDayInput(val) {
    const container = document.getElementById('container-customer-due-cycle');
    if (!container) return;
    const parsed = parseInt(val, 10);
    if (isNaN(parsed) || parsed < 1 || parsed > 31) {
        container.classList.add('hidden');
        return;
    }

    const dateThis = calculateDueDateIso(parsed, 'THIS_MONTH');
    const dateNext = calculateDueDateIso(parsed, 'NEXT_MONTH');

    const fmtThis = dateThis ? `${dateThis.split('-')[2]}/${dateThis.split('-')[1]}` : '';
    const fmtNext = dateNext ? `${dateNext.split('-')[2]}/${dateNext.split('-')[1]}` : '';

    const labelThis = document.getElementById('label-due-this-month');
    const labelNext = document.getElementById('label-due-next-month');

    if (labelThis) labelThis.innerHTML = `Neste Mês <span class="text-slate-500 font-normal">(${fmtThis})</span>`;
    if (labelNext) labelNext.innerHTML = `Próximo Mês <span class="text-slate-500 font-normal">(${fmtNext})</span>`;

    container.classList.remove('hidden');
}

function toggleInitialDebtFields(checked) {
    const container = document.getElementById('container-customer-initial-debt');
    if (!container) return;
    if (checked) {
        container.classList.remove('hidden');
        const dateInput = document.getElementById('input-customer-initial-date');
        if (dateInput && !dateInput.value) {
            dateInput.value = getTodayIsoDate();
        }
        const amtInput = document.getElementById('input-customer-initial-amount');
        if (amtInput) amtInput.focus();
    } else {
        container.classList.add('hidden');
    }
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
    document.getElementById('input-customer-credit-limit').value = '';
    document.getElementById('input-customer-due-day').value = '';

    // Reset ciclo de vencimento
    const containerCycle = document.getElementById('container-customer-due-cycle');
    if (containerCycle) containerCycle.classList.add('hidden');
    const radioNext = document.getElementById('due-cycle-next-month');
    if (radioNext) radioNext.checked = true;

    // Reset migração de caderninho
    const sectionInitialDebt = document.getElementById('section-initial-debt');
    if (sectionInitialDebt) sectionInitialDebt.classList.remove('hidden');
    const checkInitialDebt = document.getElementById('check-customer-initial-debt');
    if (checkInitialDebt) checkInitialDebt.checked = false;
    toggleInitialDebtFields(false);
    const amtInitial = document.getElementById('input-customer-initial-amount');
    if (amtInitial) amtInitial.value = '';
    const dateInitial = document.getElementById('input-customer-initial-date');
    if (dateInitial) dateInitial.value = getTodayIsoDate();
    const descInitial = document.getElementById('input-customer-initial-desc');
    if (descInitial) descInitial.value = 'Saldo anterior do caderno de fiado';

    document.getElementById('modal-customer').classList.remove('hidden');
    setTimeout(() => document.getElementById('input-customer-name').focus(), 100);
}

function openEditCustomerModal() {
    if (!activeCustomerId) return;
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    document.getElementById('modal-customer-title').innerText = 'Editar Cliente';
    document.getElementById('customer-id').value = customer.id;
    document.getElementById('input-customer-name').value = customer.name;
    document.getElementById('input-customer-phone').value = customer.phone;
    document.getElementById('input-customer-credit-limit').value = customer.limit > 0 ? customer.limit : '';
    document.getElementById('input-customer-due-day').value = customer.dueDay || '';

    // Em edição de cliente existente, ocultamos a seção de caderninho inicial
    const sectionInitialDebt = document.getElementById('section-initial-debt');
    if (sectionInitialDebt) sectionInitialDebt.classList.add('hidden');

    if (customer.dueDay) {
        handleCustomerDueDayInput(customer.dueDay);
    } else {
        const containerCycle = document.getElementById('container-customer-due-cycle');
        if (containerCycle) containerCycle.classList.add('hidden');
    }

    document.getElementById('modal-customer').classList.remove('hidden');
}

function deleteActiveCustomer() {
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem excluir clientes do sistema.', 'error');
        return;
    }
    if (!activeCustomerId) return;
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer || !window.confirm(`Excluir permanentemente o cliente "${customer.name}"?\nEsta ação apagará todo o histórico financeiro.`)) return;

    fetch(`${API_URL}/api/clientes/${activeCustomerId}`, { method: 'DELETE' })
        .then(async (response) => {
            if (response.status === 403) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || 'Apenas administradores podem excluir clientes.');
            }
            if (!response.ok) {
                throw new Error('Falha ao excluir cliente.');
            }

            customers = customers.filter(c => c.id !== activeCustomerId);
            activeCustomerId = null;
            document.getElementById('customer-detail-card').classList.add('hidden');
            document.getElementById('customer-detail-card').classList.remove('flex');
            document.getElementById('empty-state').classList.remove('hidden');
            renderCustomerList();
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
    const phone = document.getElementById('input-customer-phone').value.replace(/\D/g, '');

    if (!name || !phone) {
        showToast('Preencha o nome e o telefone do cliente.', 'error');
        return;
    }

    const creditLimitInput = document.getElementById('input-customer-credit-limit').value;
    const creditLimit = creditLimitInput !== '' ? parseFloat(creditLimitInput) : 0;

    const dueDayInput = document.getElementById('input-customer-due-day').value;
    let dueDay = null;
    if (dueDayInput !== '') {
        const parsed = parseInt(dueDayInput, 10);
        if (isNaN(parsed) || parsed < 1 || parsed > 31) {
            showToast('O dia fixo do mês deve ser entre 1 e 31.', 'error');
            return;
        }
        dueDay = parsed;
    }

    const customerId = document.getElementById('customer-id').value;
    const isEditing = customerId !== '';
    const currentCustomer = isEditing ? customers.find(c => c.id === customerId) : null;

    // Se informou dia de vencimento, calcula a data de pagamento pelo ciclo escolhido
    let calculatedDueDate = null;
    if (dueDay) {
        const cycleRadio = document.querySelector('input[name="customer-due-cycle"]:checked');
        const cycle = cycleRadio ? cycleRadio.value : 'NEXT_MONTH';
        calculatedDueDate = calculateDueDateIso(dueDay, cycle);
    }

    // Validação de dívida antiga do caderno (apenas novos cadastros)
    const hasInitialDebt = !isEditing && document.getElementById('check-customer-initial-debt')?.checked;
    let initialAmount = 0;
    let initialDate = '';
    let initialDesc = '';
    if (hasInitialDebt) {
        const amtVal = document.getElementById('input-customer-initial-amount')?.value;
        initialAmount = amtVal !== '' ? parseFloat(amtVal) : 0;
        if (isNaN(initialAmount) || initialAmount <= 0) {
            showToast('Informe o valor da dívida antiga ou desmarque a opção de migração.', 'error');
            return;
        }
        initialDate = document.getElementById('input-customer-initial-date')?.value || getTodayIsoDate();
        initialDesc = document.getElementById('input-customer-initial-desc')?.value.trim() || 'Saldo anterior do caderno de fiado';
    }

    const payload = {
        nome: name,
        telefone: phone,
        limiteCredito: isNaN(creditLimit) ? 0 : creditLimit,
        dataPagamento: dueDay ? calculatedDueDate : (isEditing ? (currentCustomer?.dueDate || null) : null),
        diaVencimento: dueDay
    };

    try {
        const response = await fetch(isEditing ? `${API_URL}/api/clientes/${customerId}` : `${API_URL}/api/clientes`, {
            method: isEditing ? 'PUT' : 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error('Falha ao salvar cliente.');
        }

        let savedCustomer = await response.json();

        // Se cadastrou dívida antiga do caderno, lança a transação com a data original
        if (hasInitialDebt && initialAmount > 0) {
            try {
                const transPayload = {
                    tipo: 'DEBT',
                    valor: initialAmount,
                    descricao: initialDesc,
                    dataRegistro: `${initialDate}T12:00:00`,
                    formaPagamento: null
                };
                const transRes = await fetch(`${API_URL}/api/clientes/${savedCustomer.id}/transacoes`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(transPayload)
                });
                if (transRes.ok) {
                    const savedTrans = await transRes.json();
                    if (!savedCustomer.historico) savedCustomer.historico = [];
                    savedCustomer.historico.push(savedTrans);
                }
            } catch (errTrans) {
                console.error('Erro ao registrar dívida inicial do caderninho:', errTrans);
                showToast('Cliente criado, mas houve falha ao registrar o saldo anterior.', 'error');
            }
        }

        const normalized = normalizeCustomer(savedCustomer);
        if (isEditing) {
            const index = customers.findIndex(c => c.id === customerId);
            if (index >= 0) {
                normalized.history = customers[index].history;
                customers[index] = normalized;
            }
        } else {
            customers.unshift(normalized);
        }
        activeCustomerId = normalized.id;

        renderCustomerList();
        selectCustomer(activeCustomerId);
        updateGlobalStats();
        saveData();
        closeCustomerModal();

        let msg = isEditing ? 'Cliente e vencimento atualizados!' : 'Novo cliente cadastrado com sucesso!';
        if (hasInitialDebt && initialAmount > 0) {
            msg = `Cliente cadastrado e saldo anterior de ${formatMoney(initialAmount)} lançado com sucesso!`;
        }
        showToast(msg, 'success');
    } catch (error) {
        console.error(error);
        showToast(error.message || 'Não foi possível salvar o cliente.', 'error');
    }
}

// QUICK CHANGE DUE DATE MODAL
function openChangeDueDateModal() {
    if (!activeCustomerId) {
        showToast('Selecione um cliente primeiro.', 'info');
        return;
    }
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    document.getElementById('due-date-customer-desc').innerText = `Defina a data combinada de vencimento para ${customer.name}.`;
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
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    const dueDateVal = document.getElementById('input-quick-due-date').value;
    const dueDayVal = document.getElementById('input-quick-due-day').value;

    const payload = {
        dataPagamento: dueDateVal ? dueDateVal : null,
        diaVencimento: dueDayVal ? parseInt(dueDayVal, 10) : null
    };

    fetch(`${API_URL}/api/clientes/${activeCustomerId}/vencimento`, {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
    })
        .then(async (response) => {
            if (!response.ok) {
                throw new Error('Falha ao atualizar data de pagamento.');
            }
            const updatedCliente = await response.json();
            customer.dueDate = updatedCliente.dataPagamento || null;
            customer.dueDay = updatedCliente.diaVencimento ? Number(updatedCliente.diaVencimento) : null;

            selectCustomer(activeCustomerId);
            updateGlobalStats();
            closeChangeDueDateModal();
            showToast('Data de pagamento atualizada com sucesso!', 'success');
        })
        .catch((error) => {
            console.error(error);
            showToast('Não foi possível salvar a data de pagamento.', 'error');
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
                throw new Error('Não foi possível criar o usuário.');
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
// NAVEGAÇÃO DE ABAS & GERENCIAMENTO DE USUÁRIOS
// ==========================================
let currentMainTab = 'clientes';
let systemUsersList = [];

function switchMainTab(tab) {
    currentMainTab = tab;
    const btnClientes = document.getElementById('tab-btn-clientes');
    const btnUsuarios = document.getElementById('tab-btn-usuarios');
    const viewClientes = document.getElementById('view-clientes');
    const viewUsuarios = document.getElementById('view-usuarios');

    const activeClass = 'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 border-emerald-600 text-emerald-700 transition';
    const inactiveClass = 'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-3 sm:px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-bold border-b-2 border-transparent text-slate-500 hover:text-slate-800 transition';

    if (tab === 'clientes') {
        if (btnClientes) btnClientes.className = activeClass;
        if (btnUsuarios) btnUsuarios.className = inactiveClass;
        if (viewClientes) viewClientes.classList.remove('hidden');
        if (viewUsuarios) viewUsuarios.classList.add('hidden');
    } else if (tab === 'usuarios') {
        if (btnUsuarios) btnUsuarios.className = activeClass;
        if (btnClientes) btnClientes.className = inactiveClass;
        if (viewClientes) viewClientes.classList.add('hidden');
        if (viewUsuarios) viewUsuarios.classList.remove('hidden');
        loadUsersList();
    }
}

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

    // Atualizar Contadores
    const totalUsers = systemUsersList.length;
    const totalAdmins = systemUsersList.filter(u => u.administrador).length;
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

    users.forEach(u => {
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

        // 1. Linha da tabela Desktop (md:table-row)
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

        // 2. Card Mobile Touch-friendly (md:hidden)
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
                    <div>
                        ${perfilBadge}
                    </div>
                </div>
                <div class="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div class="flex items-center gap-2">
                        ${statusBadge}
                    </div>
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
    const filtered = systemUsersList.filter(u =>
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
    const user = systemUsersList.find(u => Number(u.id) === Number(userId));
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
// CÁLCULO E RENDERIZAÇÃO DO EXTRATO MENSAL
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

    // Ordenar histórico em ordem cronológica (mais antigo primeiro)
    const sorted = [...customer.history].sort((a, b) => new Date(a.date) - new Date(b.date));

    const monthMap = new Map();
    let totalPagamentos = 0;

    sorted.forEach(trans => {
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
                compras: 0,
                pagamentosRegistrados: 0,
                transacoes: []
            });
        }

        const mData = monthMap.get(key);
        mData.transacoes.push(trans);

        if (trans.type === 'DEBT') {
            mData.compras += Number(trans.amount || 0);
        } else if (trans.type === 'PAYMENT') {
            const val = Number(trans.amount || 0);
            mData.pagamentosRegistrados += val;
            totalPagamentos += val;
        }
    });

    // Ordenar meses do mais antigo ao mais novo para amortização FIFO
    const months = Array.from(monthMap.values()).sort((a, b) => a.key.localeCompare(b.key));

    let remainingPayments = totalPagamentos;

    months.forEach(m => {
        const compras = m.compras;
        if (compras <= 0) {
            m.valorAbatido = 0;
            m.saldoPendente = 0;
            m.status = 'QUITADO';
            return;
        }

        const abated = Math.min(compras, remainingPayments);
        m.valorAbatido = abated;
        m.saldoPendente = Math.max(0, compras - abated);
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

    months.forEach(m => {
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

    // Contagem de meses com pendência
    const pendingMonthsCount = months.filter(m => m.saldoPendente > 0).length;
    if (countEl) {
        if (pendingMonthsCount === 0) {
            countEl.innerText = months.length > 0 ? 'Tudo quitado' : '0 meses';
            countEl.className = 'text-[11px] font-bold text-emerald-600';
        } else {
            countEl.innerText = `${pendingMonthsCount} mês(es) com saldo em aberto`;
            countEl.className = 'text-[11px] font-bold text-rose-600';
        }
    }

    if (months.length === 0) {
        listEl.innerHTML = `
            <div class="p-4 text-center text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                Nenhuma compra ou pagamento registrado ainda.
            </div>
        `;
        return;
    }

    // Se houver débitos pendentes, exibir o bloco comparativo: Meses Anteriores vs Mês Atual vs Total
    if (breakdown.totalDebitoPendente > 0) {
        const summaryCard = document.createElement('div');
        summaryCard.className = 'p-3 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5';

        const now = new Date();
        const curMonthName = getMonthNamePt(now.getMonth());

        summaryCard.innerHTML = `
            <!-- Dívida Anterior -->
            <div class="p-2.5 rounded-lg border ${breakdown.totalDebitoAnterior > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50 border-emerald-200'}">
                <span class="text-[10px] font-extrabold uppercase ${breakdown.totalDebitoAnterior > 0 ? 'text-rose-700' : 'text-emerald-700'} block">
                    <i class="fa-solid ${breakdown.totalDebitoAnterior > 0 ? 'fa-clock-rotate-left' : 'fa-check'} text-[9px]"></i> Débito Meses Anteriores
                </span>
                <span class="text-sm font-black ${breakdown.totalDebitoAnterior > 0 ? 'text-rose-600' : 'text-emerald-700'} block mt-0.5">
                    ${breakdown.totalDebitoAnterior > 0 ? formatMoney(breakdown.totalDebitoAnterior) : 'Sem pendências'}
                </span>
                ${breakdown.totalDebitoAnterior > 0 ? `<span class="text-[10px] text-rose-600/80 font-medium">Valor não quitado de meses passados</span>` : ''}
            </div>

            <!-- Mês Atual -->
            <div class="p-2.5 rounded-lg border ${breakdown.totalDebitoAtual > 0 ? 'bg-indigo-50 border-indigo-200' : 'bg-slate-100 border-slate-200'}">
                <span class="text-[10px] font-extrabold uppercase text-indigo-700 block">
                    <i class="fa-solid fa-calendar-day text-[9px]"></i> Mês Atual (${curMonthName})
                </span>
                <span class="text-sm font-black text-indigo-800 block mt-0.5">
                    ${formatMoney(breakdown.totalDebitoAtual)}
                </span>
                <span class="text-[10px] text-slate-500 font-medium">Compras do mês corrente</span>
            </div>

            <!-- Total a Pagar -->
            <div class="p-2.5 rounded-lg border bg-amber-50 border-amber-300">
                <span class="text-[10px] font-extrabold uppercase text-amber-800 block">
                    <i class="fa-solid fa-calculator text-[9px]"></i> Total Geral a Pagar
                </span>
                <span class="text-sm font-black text-amber-800 block mt-0.5">
                    ${formatMoney(breakdown.totalDebitoPendente)}
                </span>
                <span class="text-[10px] text-amber-700 font-semibold">Anterior + Mês Atual</span>
            </div>
        `;
        listEl.appendChild(summaryCard);
    }

    // Listagem dos meses: ordenados do mais recente para o mais antigo para leitura natural
    const displayMonths = [...months].reverse();

    displayMonths.forEach(m => {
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
                        Comprado: <strong>${formatMoney(m.compras)}</strong> • Abatido: <strong class="text-emerald-700">${formatMoney(m.valorAbatido)}</strong>
                    </span>
                </div>
                <div class="sm:text-right">
                    <span class="text-xs font-bold text-emerald-600">R$ 0,00 pendente</span>
                </div>
            `;
        } else if (m.status === 'PARCIAL') {
            const percentPaid = m.compras > 0 ? Math.round((m.valorAbatido / m.compras) * 100) : 0;
            item.className = 'p-3.5 rounded-xl border-2 border-amber-300 bg-amber-50/40 flex flex-col gap-2.5 shadow-2xs';
            item.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-extrabold text-xs text-amber-950">${m.label} ${isCurrentMonth ? '<span class="text-[10px] font-bold text-indigo-700">(Mês Atual)</span>' : ''}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded-md font-extrabold bg-amber-200 text-amber-900 flex items-center gap-1">
                            <i class="fa-solid fa-clock-rotate-left text-[9px]"></i> Pagou Parte (${percentPaid}%)
                        </span>
                    </div>
                    <div class="text-right">
                        <span class="text-xs font-black text-rose-600">Pendente: ${formatMoney(m.saldoPendente)}</span>
                    </div>
                </div>

                <!-- Barra de progresso de pagamento -->
                <div class="w-full bg-amber-100 rounded-full h-1.5 overflow-hidden">
                    <div class="bg-emerald-500 h-1.5 rounded-full" style="width: ${percentPaid}%"></div>
                </div>

                <div class="grid grid-cols-3 gap-2 text-[11px] bg-white/90 p-2 rounded-lg border border-amber-200 text-center sm:text-left">
                    <div>
                        <span class="text-slate-400 block text-[10px] uppercase font-bold">Total Comprado</span>
                        <strong class="text-slate-800">${formatMoney(m.compras)}</strong>
                    </div>
                    <div>
                        <span class="text-emerald-700 block text-[10px] uppercase font-bold">Já Abatido</span>
                        <strong class="text-emerald-600 font-extrabold">${formatMoney(m.valorAbatido)}</strong>
                    </div>
                    <div>
                        <span class="text-rose-700 block text-[10px] uppercase font-bold">Resta Pagar</span>
                        <strong class="text-rose-600 font-black">${formatMoney(m.saldoPendente)}</strong>
                    </div>
                </div>
            `;
        } else {
            // TOTALMENTE PENDENTE
            item.className = 'p-3.5 rounded-xl border-2 border-rose-200 bg-rose-50/40 flex flex-col gap-2 shadow-2xs';
            item.innerHTML = `
                <div class="flex items-center justify-between">
                    <div class="flex items-center gap-2 flex-wrap">
                        <span class="font-extrabold text-xs text-rose-950">${m.label} ${isCurrentMonth ? '<span class="text-[10px] font-bold text-indigo-700">(Mês Atual)</span>' : ''}</span>
                        <span class="text-[10px] px-2 py-0.5 rounded-md font-extrabold bg-rose-100 text-rose-800 flex items-center gap-1">
                            <i class="fa-solid fa-triangle-exclamation text-[9px]"></i> Totalmente Pendente
                        </span>
                    </div>
                    <div class="text-right">
                        <span class="text-xs font-black text-rose-600">Pendente: ${formatMoney(m.saldoPendente)}</span>
                    </div>
                </div>
                <div class="grid grid-cols-3 gap-2 text-[11px] bg-white/90 p-2 rounded-lg border border-rose-200 text-center sm:text-left">
                    <div>
                        <span class="text-slate-400 block text-[10px] uppercase font-bold">Total Comprado</span>
                        <strong class="text-slate-800">${formatMoney(m.compras)}</strong>
                    </div>
                    <div>
                        <span class="text-slate-400 block text-[10px] uppercase font-bold">Abatido</span>
                        <span class="text-slate-400 font-medium">R$ 0,00</span>
                    </div>
                    <div>
                        <span class="text-rose-700 block text-[10px] uppercase font-bold">Resta Pagar</span>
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
    const customer = customers.find(c => c.id === activeCustomerId);
    if (!customer) return;

    const balance = calculateBalance(customer);
    const history = customer.history || [];
    const breakdown = calculateMonthlyBreakdown(customer);

    const storeName = (storeConfig && storeConfig.nomeLoja && storeConfig.nomeLoja.trim())
        ? storeConfig.nomeLoja.trim()
        : 'SIM CAR RISCOS E MOSSAS';

    let msg = `Olá, *${customer.name}*! 👋\n`;
    msg += `Aqui está o resumo da sua conta na *${storeName}*:\n\n`;

    // Detalhamento de débitos por mês (conforme solicitado)
    if (balance > 0 && breakdown.months.length > 0) {
        const pendingMonths = breakdown.months.filter(m => m.saldoPendente > 0);
        if (pendingMonths.length > 0) {
            msg += `📅 *EXTRATO & DÉBITOS POR MÊS:*\n`;
            pendingMonths.forEach(m => {
                if (m.status === 'PARCIAL') {
                    msg += `• *${m.label}:*\n`;
                    msg += `   - Total comprado: ${formatMoney(m.compras)}\n`;
                    msg += `   - Abatido/pago: ${formatMoney(m.valorAbatido)}\n`;
                    msg += `   - ⚠️ *Pendente deste mês: ${formatMoney(m.saldoPendente)}*\n\n`;
                } else {
                    msg += `• *${m.label}:*\n`;
                    msg += `   - Total comprado: ${formatMoney(m.compras)}\n`;
                    msg += `   - ⚠️ *Pendente deste mês: ${formatMoney(m.saldoPendente)}*\n\n`;
                }
            });

            if (breakdown.totalDebitoAnterior > 0) {
                msg += `📌 *Resumo das Pendências:*\n`;
                msg += `• Débito de meses anteriores: *${formatMoney(breakdown.totalDebitoAnterior)}*\n`;
                if (breakdown.totalDebitoAtual > 0) {
                    msg += `• Compras deste mês: *${formatMoney(breakdown.totalDebitoAtual)}*\n`;
                }
                msg += `\n`;
            }
        }
    }

    if (history.length > 0) {
        msg += `📋 *Últimos Lançamentos:*\n`;
        const recent = [...history].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);

        recent.forEach(t => {
            const dt = new Date(t.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            if (t.type === 'DEBT') {
                msg += `• ${dt} - ${t.description || 'Compra'}: *+${formatMoney(t.amount)}*\n`;
            } else {
                const methodLabel = t.paymentMethod ? ` (${getPaymentMethodName(t.paymentMethod)})` : '';
                msg += `• ${dt} - ${t.description || 'Pagamento'}${methodLabel}: *-${formatMoney(t.amount)}*\n`;
            }
        });
        msg += `\n`;
    }

    if (balance > 0) {
        msg += `💰 *VALOR TOTAL A PAGAR:* *${formatMoney(balance)}*\n`;
        const dueInfo = getDueDateInfo(customer, balance);
        if (dueInfo.hasDueDate) {
            msg += `📅 *Vencimento Combinado:* ${dueInfo.dateLabel} (${dueInfo.statusLabel})\n`;
        }
        msg += `\nVocê pode efetuar o pagamento via PIX ou diretamente no caixa.\n`;

        if (storeConfig && storeConfig.chavePix && storeConfig.chavePix.trim()) {
            let pixLine = `🔑 *Chave PIX:* ${storeConfig.chavePix.trim()}`;
            if (storeConfig.beneficiarioPix && storeConfig.beneficiarioPix.trim()) {
                pixLine += ` (${storeConfig.beneficiarioPix.trim()})`;
            }
            msg += `${pixLine}\n\n`;
        } else {
            msg += `🔑 *Chave PIX:* (Consulte no caixa)\n\n`;
        }

        msg += `Qualquer dúvida estamos à disposição! Obrigado. 🙏`;
    } else {
        msg += `✅ *Sua conta está totalmente QUITADA!* Muito obrigado! 🎉`;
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
        bgColor = 'bg-rose-600 text-white';
        icon = 'fa-cart-shopping';
    } else if (type === 'error') {
        bgColor = 'bg-red-700 text-white';
        icon = 'fa-triangle-exclamation';
    }

    toast.className = `${bgColor} px-4 py-3 rounded-xl shadow-xl flex items-center gap-3 text-sm font-semibold transform transition-all duration-300 translate-y-5 opacity-0 pointer-events-auto`;
    toast.innerHTML = `<i class="fa-solid ${icon} text-base"></i> <span>${message}</span>`;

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
// BACKUP & RECUPERAÇÃO (ADMIN)
// ==========================================

function openBackupModal() {
    if (!currentUserIsAdmin) {
        showToast('Apenas administradores podem gerenciar backups.', 'error');
        return;
    }
    const modal = document.getElementById('modal-backup');
    if (modal) {
        modal.classList.remove('hidden');
        carregarStatusBackup();
    }
}

function closeBackupModal() {
    const modal = document.getElementById('modal-backup');
    if (modal) {
        modal.classList.add('hidden');
    }
}

async function carregarStatusBackup() {
    const tag = document.getElementById('backup-status-tag');
    const msg = document.getElementById('backup-status-msg');
    const emailInput = document.getElementById('input-backup-email');

    try {
        const response = await fetch(`${API_URL}/api/backup/status`);
        if (!response.ok) {
            throw new Error('Falha ao obter status de backup.');
        }
        const data = await response.json();

        if (emailInput && data.emailDestino) {
            emailInput.value = data.emailDestino;
        }

        if (tag) {
            if (data.ultimoStatus === 'SUCESSO') {
                tag.className = 'px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800';
                tag.textContent = 'Sucesso';
            } else if (data.ultimoStatus === 'ERRO') {
                tag.className = 'px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800';
                tag.textContent = 'Falha';
            } else {
                tag.className = 'px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-700';
                tag.textContent = data.ativo ? 'Ativo (Às 02:00)' : 'Desativado';
            }
        }

        if (msg) {
            const dataExec = data.ultimaExecucaoData ? `Última tentativa: ${data.ultimaExecucaoData}. ` : '';
            msg.textContent = `${dataExec}${data.ultimaMensagem || 'Rotina pronta para rodar diariamente às 02h.'}`;
        }
    } catch (err) {
        console.error('Erro ao consultar status do backup:', err);
        if (msg) msg.textContent = 'Não foi possível carregar os detalhes do backup no momento.';
    }
}

async function salvarEmailBackup() {
    const emailInput = document.getElementById('input-backup-email');
    if (!emailInput) return;

    const email = emailInput.value.trim();
    if (!email || !email.includes('@')) {
        showToast('Por favor, informe um e-mail válido.', 'error');
        emailInput.focus();
        return;
    }

    try {
        const response = await fetch(`${API_URL}/api/backup/email-destino`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email })
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || 'Erro ao salvar e-mail de backup.');
        }

        showToast(data.mensagem || 'E-mail de backup salvo com sucesso!', 'success');
        carregarStatusBackup();
    } catch (err) {
        showToast(err.message || 'Erro de comunicação ao salvar e-mail.', 'error');
    }
}

async function dispararBackupEmailAgora() {
    const btn = document.getElementById('btn-backup-email-now');
    const emailInput = document.getElementById('input-backup-email');
    const email = emailInput ? emailInput.value.trim() : '';

    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Enviando...';
    }

    showToast('Gerando dados e enviando por e-mail...', 'info');

    try {
        const response = await fetch(`${API_URL}/api/backup/enviar-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email })
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.mensagem || 'Falha ao enviar backup por e-mail.');
        }

        showToast('E-mail de backup enviado com sucesso! Verifique sua caixa de entrada.', 'success');
        carregarStatusBackup();
    } catch (err) {
        showToast(err.message || 'Falha ao disparar o e-mail de backup.', 'error');
        carregarStatusBackup();
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
    }
}

function baixarBackupJsonAgora() {
    showToast('Iniciando download do arquivo de backup...', 'info');
    window.location.href = `${API_URL}/api/backup/download`;
}

async function executarRestauracaoBackup() {
    const fileInput = document.getElementById('input-backup-file');
    const limparAntesCheck = document.getElementById('check-limpar-antes');
    const btn = document.getElementById('btn-restaurar-backup');

    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        showToast('Selecione um arquivo .json de backup para restaurar!', 'error');
        return;
    }

    const arquivo = fileInput.files[0];
    const limparAntes = limparAntesCheck ? limparAntesCheck.checked : true;

    const confirmMsg = limparAntes
        ? 'ATENÇÃO: A opção "Limpar dados atuais" está marcada.\nTodos os registros atuais serão substituídos pelo conteúdo deste arquivo.\n\nDeseja realmente continuar?'
        : 'Confirma a importação e mesclagem dos dados deste arquivo de backup?';

    if (!confirm(confirmMsg)) {
        return;
    }

    const formData = new FormData();
    formData.append('arquivo', arquivo);
    formData.append('limparAntes', limparAntes);

    const originalHtml = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Restaurando dados...';
    }

    showToast('Restaurando banco de dados a partir do backup...', 'info');

    try {
        const response = await fetch(`${API_URL}/api/backup/restaurar`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || 'Erro durante a restauração do backup.');
        }

        showToast(data.mensagem || 'Backup restaurado com sucesso!', 'success');
        fileInput.value = '';

        // Recarrega os clientes e dashboard para refletir os dados restaurados
        if (typeof fetchCustomers === 'function') {
            fetchCustomers();
        }
        if (typeof loadPixConfig === 'function') {
            loadPixConfig();
        }

        setTimeout(() => closeBackupModal(), 1500);
    } catch (err) {
        showToast(err.message || 'Falha ao restaurar backup.', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalHtml;
        }
    }
}

