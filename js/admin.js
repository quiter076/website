// admin.js — под admin.html (sidebar + tables + modals with .modal-backdrop.active)
// localStorage keys: products, orders, clients, adminPassword
document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const VERSION = 'admin.js FINAL for admin.html (product-add-btn + product-modal)';
    console.log(VERSION);

    const LS = {
        PRODUCTS: 'products',
        ORDERS: 'orders',
        CLIENTS: 'clients',
        ADMIN_PASS: 'adminPassword',
    };

    // ---------- helpers ----------
    const qs = (s, r = document) => r.querySelector(s);
    const qsa = (s, r = document) => Array.from(r.querySelectorAll(s));

    const safeParse = (str, fallback) => {
        try {
            const v = JSON.parse(str);
            return v ?? fallback;
        } catch {
            return fallback;
        }
    };

    const loadArray = (key) => {
        const v = safeParse(localStorage.getItem(key) || '[]', []);
        return Array.isArray(v) ? v : [];
    };

    const saveArray = (key, arr) => localStorage.setItem(key, JSON.stringify(arr));

    const fmtMoney = (v) => `${Number(v || 0).toLocaleString('ru-RU')} ₽`;
    const fmtDate = (iso) => {
        try { return new Date(iso).toLocaleString('ru-RU'); } catch { return ''; }
    };

    const normStatus = (s) => {
        const v = String(s || '').trim();
        return v || 'Новый';
    };

    const getOrderId = (o) => (o && (o.id ?? o.orderId ?? o.orderNumber)) ?? null;

    // ---------- nav (sidebar) ----------
    const adminNavLinks = qsa('.admin-nav a');
    const adminSections = qsa('.admin-section');

    function openSection(id) {
        adminNavLinks.forEach(a => a.parentElement?.classList.remove('active'));
        adminSections.forEach(s => s.classList.remove('active'));

        const link = adminNavLinks.find(a => (a.getAttribute('href') || '') === `#${id}`);
        if (link) link.parentElement?.classList.add('active');

        const section = document.getElementById(id);
        if (section) section.classList.add('active');
    }

    adminNavLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const id = String(link.getAttribute('href') || '').replace('#', '');
            if (id) openSection(id);
        });
    });

    // logout
    const logoutBtn = document.getElementById('admin-logout');
    logoutBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        alert('Выход выполнен.');
        window.location.href = 'index.html';
    });

    // ---------- derive clients ----------
    function deriveClientsFromOrders(orders) {
        const map = new Map();

        orders.forEach(o => {
            const c = o?.customer || o?.client || {};
            const phone = String(c.phone || '').trim();
            const email = String(c.email || '').trim();
            const key = phone || email;
            if (!key) return;

            const createdAt = o.createdAt || o.date || new Date().toISOString();

            if (!map.has(key)) {
                map.set(key, {
                    id: Date.now() + Math.floor(Math.random() * 100000),
                    name: String(c.name || '').trim(),
                    phone,
                    email,
                    city: String(c.city || '').trim(),
                    ordersCount: 1,
                    createdAt,
                    updatedAt: createdAt,
                });
            } else {
                const prev = map.get(key);
                prev.ordersCount += 1;
                prev.updatedAt = createdAt;
                prev.name = String(c.name || prev.name || '').trim();
                prev.city = String(c.city || prev.city || '').trim();
            }
        });

        return Array.from(map.values())
            .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    }

    // ---------- dashboard ----------
    const statProducts = document.getElementById('stat-products');
    const statOrdersNew = document.getElementById('stat-orders-new');
    const statClients = document.getElementById('stat-clients');
    const statRevenue = document.getElementById('stat-revenue');

    const dashboardOrdersTbody = document.getElementById('dashboard-orders-tbody');
    const dashboardClientsTbody = document.getElementById('dashboard-clients-tbody');

    function renderDashboard() {
        const products = loadArray(LS.PRODUCTS);
        const orders = loadArray(LS.ORDERS);

        let clients = loadArray(LS.CLIENTS);
        if (!clients.length) clients = deriveClientsFromOrders(orders);

        const newCount = orders.filter(o => normStatus(o.status) === 'Новый').length;
        const revenue = orders
            .filter(o => normStatus(o.status) !== 'Отменен')
            .reduce((s, o) => s + Number(o.total || 0), 0);

        if (statProducts) statProducts.textContent = String(products.length);
        if (statOrdersNew) statOrdersNew.textContent = String(newCount);
        if (statClients) statClients.textContent = String(clients.length);
        if (statRevenue) statRevenue.textContent = fmtMoney(revenue);

        // last orders (top 6)
        if (dashboardOrdersTbody) {
            const last = [...orders].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 6);
            dashboardOrdersTbody.innerHTML = '';

            if (!last.length) {
                dashboardOrdersTbody.innerHTML = `<tr><td colspan="6" class="muted">Нет данных</td></tr>`;
            } else {
                dashboardOrdersTbody.innerHTML = last.map(o => {
                    const c = o.customer || {};
                    return `
            <tr>
              <td><b>${String(o.orderNumber || getOrderId(o) || '')}</b></td>
              <td>${fmtDate(o.createdAt)}</td>
              <td>${String(c.name || '')}</td>
              <td>${String(c.phone || '')}</td>
              <td>${fmtMoney(o.total)}</td>
              <td><span class="badge badge-new">${normStatus(o.status)}</span></td>
            </tr>
          `;
                }).join('');
            }
        }

        // new clients (top 6)
        if (dashboardClientsTbody) {
            const last = [...clients].slice(0, 6);
            dashboardClientsTbody.innerHTML = '';

            if (!last.length) {
                dashboardClientsTbody.innerHTML = `<tr><td colspan="5" class="muted">Нет данных</td></tr>`;
            } else {
                dashboardClientsTbody.innerHTML = last.map(c => `
          <tr>
            <td><b>${String(c.name || '')}</b></td>
            <td>${String(c.phone || '')}</td>
            <td>${String(c.email || '')}</td>
            <td>${String(c.city || '')}</td>
            <td>${Number(c.ordersCount || 0)}</td>
          </tr>
        `).join('');
            }
        }
    }

    // ---------- PRODUCTS ----------
    const productAddBtn = document.getElementById('product-add-btn');
    const productExportBtn = document.getElementById('product-export-btn');
    const productImportBtn = document.getElementById('product-import-btn');
    const productWipeBtn = document.getElementById('product-wipe-btn');

    const productSearch = document.getElementById('product-search');
    const categoryFilter = document.getElementById('category-filter');
    const statusFilter = document.getElementById('status-filter');
    const productsTbody = document.getElementById('products-tbody');

    // Product modal
    const productModal = document.getElementById('product-modal');
    const productModalClose = document.getElementById('product-modal-close');
    const productModalTitle = document.getElementById('product-modal-title');
    const productForm = document.getElementById('product-form');

    const pId = document.getElementById('p-id');
    const pPrice = document.getElementById('p-price');
    const pTitle = document.getElementById('p-title');
    const pCategory = document.getElementById('p-category');
    const pImage = document.getElementById('p-image');
    const pDesc = document.getElementById('p-desc');
    const pStatus = document.getElementById('p-status');

    const productClearBtn = document.getElementById('product-clear-btn');

    let editingProductId = null;

    function openProductModal(product = null) {
        editingProductId = product ? Number(product.id) : null;

        productForm?.reset();
        if (pId) pId.value = product ? String(product.id ?? '') : '';
        if (pPrice) pPrice.value = product ? String(product.price ?? '') : '';
        if (pTitle) pTitle.value = product ? String(product.name ?? '') : '';
        if (pCategory) pCategory.value = product ? String(product.category ?? '') : '';
        if (pImage) pImage.value = product ? String(product.image ?? '') : '';
        if (pDesc) pDesc.value = product ? String(product.description ?? '') : '';
        if (pStatus) pStatus.value = product ? String(product.status ?? 'active') : 'active';

        if (productModalTitle) productModalTitle.textContent = product ? 'Редактировать товар' : 'Добавить товар';

        productModal?.classList.add('active');
        productModal?.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeProductModal() {
        productModal?.classList.remove('active');
        productModal?.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        editingProductId = null;
    }

    productAddBtn?.addEventListener('click', () => openProductModal(null));
    productModalClose?.addEventListener('click', closeProductModal);
    productModal?.addEventListener('click', (e) => {
        if (e.target === productModal) closeProductModal();
    });

    productClearBtn?.addEventListener('click', () => {
        editingProductId = null;
        productForm?.reset();
        if (pStatus) pStatus.value = 'active';
    });

    function productMatches(p) {
        const q = String(productSearch?.value || '').trim().toLowerCase();
        const cat = String(categoryFilter?.value || 'all');
        const st = String(statusFilter?.value || 'all');

        const name = String(p.name || '').toLowerCase();

        const okQ = !q || name.includes(q);
        const okCat = cat === 'all' || String(p.category || '') === cat;
        const okSt = st === 'all' || String(p.status || 'active') === st;

        return okQ && okCat && okSt;
    }

    function renderProducts() {
        if (!productsTbody) return;

        const products = loadArray(LS.PRODUCTS).filter(productMatches);
        productsTbody.innerHTML = '';

        if (!products.length) {
            productsTbody.innerHTML = `<tr><td colspan="6" class="muted">Нет товаров</td></tr>`;
            return;
        }

        products.forEach(p => {
            const statusText = String(p.status || 'active') === 'active' ? 'Активен' : 'Неактивен';

            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td>${p.image ? `<img src="${p.image}" alt="">` : `<span class="muted">—</span>`}</td>
        <td><b>${String(p.name || '')}</b></td>
        <td>${String(p.category || '')}</td>
        <td>${fmtMoney(p.price)}</td>
        <td>${statusText}</td>
        <td class="actions">
          <button class="btn-small btn-edit" type="button" data-action="edit" data-id="${p.id}">✎</button>
          <button class="btn-small btn-del" type="button" data-action="del" data-id="${p.id}">🗑</button>
        </td>
      `;
            productsTbody.appendChild(tr);
        });
    }

    productsTbody?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action][data-id]');
        if (!btn) return;

        const action = btn.dataset.action;
        const id = Number(btn.dataset.id);

        const products = loadArray(LS.PRODUCTS);
        const item = products.find(x => Number(x.id) === id);

        if (action === 'edit' && item) {
            openProductModal(item);
            return;
        }

        if (action === 'del') {
            if (!confirm('Удалить товар?')) return;
            saveArray(LS.PRODUCTS, products.filter(x => Number(x.id) !== id));
            renderAll();
        }
    });

    productForm?.addEventListener('submit', (e) => {
        e.preventDefault();

        const name = String(pTitle?.value || '').trim();
        if (!name) return alert('Введите название товара.');

        const products = loadArray(LS.PRODUCTS);

        const idFromInput = Number(String(pId?.value || '').trim()) || null;
        const id = editingProductId ?? idFromInput ?? Date.now();

        const price = Number(String(pPrice?.value || '').replace(/\s/g, '').replace(/[^\d.-]/g, '')) || 0;

        const product = {
            id,
            name,
            price,
            category: String(pCategory?.value || '').trim(),
            image: String(pImage?.value || '').trim(),
            description: String(pDesc?.value || '').trim(),
            status: String(pStatus?.value || 'active'),
        };

        const idx = products.findIndex(x => Number(x.id) === Number(id));
        if (idx >= 0) products[idx] = product;
        else products.unshift(product);

        saveArray(LS.PRODUCTS, products);
        closeProductModal();
        renderAll();
    });

    productSearch?.addEventListener('input', renderProducts);
    categoryFilter?.addEventListener('change', renderProducts);
    statusFilter?.addEventListener('change', renderProducts);

    productWipeBtn?.addEventListener('click', () => {
        if (!confirm('Удалить все товары?')) return;
        saveArray(LS.PRODUCTS, []);
        renderAll();
    });

    productExportBtn?.addEventListener('click', () => {
        const data = JSON.stringify(loadArray(LS.PRODUCTS), null, 2);
        const blob = new Blob([data], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = 'products.json';
        a.click();

        URL.revokeObjectURL(url);
    });

    productImportBtn?.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'application/json';

        input.addEventListener('change', async () => {
            const f = input.files?.[0];
            if (!f) return;

            const parsed = safeParse(await f.text(), null);
            if (!Array.isArray(parsed)) return alert('Неверный JSON: нужен массив товаров.');

            saveArray(LS.PRODUCTS, parsed);
            renderAll();
        });

        input.click();
    });

    // ---------- ORDERS ----------
    const ordersSearch = document.getElementById('orders-search');
    const ordersStatusFilter = document.getElementById('orders-status-filter');
    const ordersWipeBtn = document.getElementById('orders-wipe-btn');
    const ordersTbody = document.getElementById('orders-tbody');

    // Order modal
    const orderModal = document.getElementById('order-modal');
    const orderModalClose = document.getElementById('order-modal-close');
    const orderModalBody = document.getElementById('order-modal-body');

    function openOrderModal(order) {
        if (!orderModal || !orderModalBody) return;

        const c = order.customer || {};
        const items = Array.isArray(order.items) ? order.items : [];

        orderModalBody.innerHTML = `
      <div><b>Номер:</b> ${String(order.orderNumber || getOrderId(order) || '')}</div>
      <div><b>Дата:</b> ${fmtDate(order.createdAt)}</div>
      <div><b>Статус:</b> ${normStatus(order.status)}</div>
      <hr />
      <div><b>Клиент:</b> ${String(c.name || '')}</div>
      <div><b>Телефон:</b> ${String(c.phone || '')}</div>
      <div><b>Email:</b> ${String(c.email || '')}</div>
      <div><b>Город:</b> ${String(c.city || '')}</div>
      <div><b>Адрес:</b> ${String(c.address || '')}</div>
      <hr />
      <div><b>Сумма:</b> ${fmtMoney(order.total)}</div>
      <div class="muted" style="margin-top:10px"><b>Позиции:</b></div>
      <ul style="margin:6px 0 0 18px">
        ${items.length ? items.map(it => `<li>${String(it.name || it.id || '')} × ${Number(it.quantity || 0)}</li>`).join('') : '<li class="muted">Нет позиций</li>'}
      </ul>
    `;

        orderModal.classList.add('active');
        orderModal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
    }

    function closeOrderModal() {
        orderModal?.classList.remove('active');
        orderModal?.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    orderModalClose?.addEventListener('click', closeOrderModal);
    orderModal?.addEventListener('click', (e) => {
        if (e.target === orderModal) closeOrderModal();
    });

    function orderMatches(o) {
        const q = String(ordersSearch?.value || '').trim().toLowerCase();
        const st = String(ordersStatusFilter?.value || 'all');

        const c = o.customer || {};
        const num = String(o.orderNumber || getOrderId(o) || '').toLowerCase();
        const name = String(c.name || '').toLowerCase();
        const phone = String(c.phone || '').toLowerCase();

        const okQ = !q || num.includes(q) || name.includes(q) || phone.includes(q);
        const okSt = st === 'all' || normStatus(o.status) === st;

        return okQ && okSt;
    }

    function renderOrders() {
        if (!ordersTbody) return;

        const orders = loadArray(LS.ORDERS).filter(orderMatches);
        ordersTbody.innerHTML = '';

        if (!orders.length) {
            ordersTbody.innerHTML = `<tr><td colspan="8" class="muted">Нет заказов</td></tr>`;
            return;
        }

        orders.forEach(o => {
            const c = o.customer || {};
            const id = getOrderId(o);

            const status = normStatus(o.status);
            const badgeClass =
                status === 'Доставлен' ? 'badge-done' :
                    status === 'Отменен' ? 'badge-cancel' :
                        'badge-new';

            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td><b>${String(o.orderNumber || id || '')}</b></td>
        <td>${fmtDate(o.createdAt)}</td>
        <td>${String(c.name || '')}</td>
        <td>${String(c.phone || '')}</td>
        <td>${String(c.address || '')}</td>
        <td>${fmtMoney(o.total)}</td>
        <td><span class="badge ${badgeClass}">${status}</span></td>
        <td class="actions">
          <button class="btn-small btn-view" type="button" data-action="view" data-id="${id}">👁</button>
          <button class="btn-small btn-edit" type="button" data-action="status" data-id="${id}">Статус</button>
          <button class="btn-small btn-del" type="button" data-action="del" data-id="${id}">🗑</button>
        </td>
      `;
            ordersTbody.appendChild(tr);
        });
    }

    ordersTbody?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action][data-id]');
        if (!btn) return;

        const action = btn.dataset.action;
        const id = btn.dataset.id;

        const orders = loadArray(LS.ORDERS);
        const idx = orders.findIndex(o => String(getOrderId(o)) === String(id));
        if (idx < 0) return;

        if (action === 'view') {
            openOrderModal(orders[idx]);
            return;
        }

        if (action === 'del') {
            if (!confirm('Удалить заказ?')) return;
            orders.splice(idx, 1);
            saveArray(LS.ORDERS, orders);
            renderAll();
            return;
        }

        if (action === 'status') {
            const cur = normStatus(orders[idx].status);
            const next = prompt('Введите статус: Новый / В работе / Доставлен / Отменен', cur);
            if (!next) return;
            orders[idx].status = String(next).trim();
            saveArray(LS.ORDERS, orders);
            renderAll();
        }
    });

    ordersSearch?.addEventListener('input', renderOrders);
    ordersStatusFilter?.addEventListener('change', renderOrders);

    ordersWipeBtn?.addEventListener('click', () => {
        if (!confirm('Удалить все заказы?')) return;
        saveArray(LS.ORDERS, []);
        renderAll();
    });

    // ---------- CLIENTS ----------
    const clientsTbody = document.getElementById('clients-tbody');

    function renderClients() {
        if (!clientsTbody) return;

        const orders = loadArray(LS.ORDERS);
        let clients = loadArray(LS.CLIENTS);
        if (!clients.length) clients = deriveClientsFromOrders(orders);

        clientsTbody.innerHTML = '';

        if (!clients.length) {
            clientsTbody.innerHTML = `<tr><td colspan="6" class="muted">Нет клиентов</td></tr>`;
            return;
        }

        clients.forEach(c => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
        <td><b>${String(c.name || '')}</b></td>
        <td>${String(c.phone || '')}</td>
        <td>${String(c.city || '')}</td>
        <td>${Number(c.ordersCount || 0)}</td>
        <td>${fmtDate(c.updatedAt || c.createdAt)}</td>
        <td class="actions">
          <button class="btn-small btn-del" type="button" data-action="del-client" data-id="${c.id}">🗑</button>
        </td>
      `;
            clientsTbody.appendChild(tr);
        });
    }

    clientsTbody?.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-action="del-client"][data-id]');
        if (!btn) return;

        const id = Number(btn.dataset.id);
        if (!confirm('Удалить клиента?')) return;

        const clients = loadArray(LS.CLIENTS).filter(c => Number(c.id) !== id);
        saveArray(LS.CLIENTS, clients);
        renderAll();
    });

    // ---------- SETTINGS ----------
    const adminNewPass = document.getElementById('admin-new-pass');
    const adminSavePass = document.getElementById('admin-save-pass');

    adminSavePass?.addEventListener('click', () => {
        const next = String(adminNewPass?.value || '').trim();
        if (!next) return alert('Введите новый пароль.');

        localStorage.setItem(LS.ADMIN_PASS, next);
        adminNewPass.value = '';
        alert('Пароль сохранен в localStorage.');
    });

    // ---------- render all ----------
    function renderAll() {
        renderDashboard();
        renderProducts();
        renderOrders();
        renderClients();
    }

    renderAll();

    window.addEventListener('storage', (e) => {
        if ([LS.PRODUCTS, LS.ORDERS, LS.CLIENTS].includes(e.key)) renderAll();
    });
});
