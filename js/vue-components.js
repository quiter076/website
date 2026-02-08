/* vue-components.js — единый Vue-файл для catalog/cart/checkout
   - products: localStorage('products') -> /api/products -> demo
   - cart: localStorage('cartItems')
   - orders: localStorage('orders') (чтобы админка видела заказы)
*/
(function () {
    'use strict';

    if (!window.Vue) return;

    const mountEl = document.getElementById('app');
    if (!mountEl) return;

    const { createApp } = window.Vue;

    const LS_CART_KEY = 'cartItems';
    const LS_PRODUCTS_KEY = 'products';
    const LS_ORDERS_KEY = 'orders';
    const LS_CLIENTS_KEY = 'clients';

    function safeParse(str, fallback) {
        try {
            const v = JSON.parse(str);
            return v ?? fallback;
        } catch {
            return fallback;
        }
    }

    function nowIso() {
        return new Date().toISOString();
    }

    function pad2(n) {
        return String(n).padStart(2, '0');
    }

    function genOrderNumber() {
        const d = new Date();
        return `FJ-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
    }

    function loadCart() {
        const v = safeParse(localStorage.getItem(LS_CART_KEY) || '[]', []);
        return Array.isArray(v)
            ? v.map(x => ({ id: Number(x.id), quantity: Number(x.quantity || 1) }))
            : [];
    }

    function saveCart(cartItems) {
        localStorage.setItem(LS_CART_KEY, JSON.stringify(cartItems));
    }

    function syncHeaderCartCount(cartItems) {
        const total = (cartItems || []).reduce((s, x) => s + Number(x.quantity || 0), 0);
        document.querySelectorAll('.cart-count').forEach(el => (el.textContent = String(total)));
    }

    function normalizeProduct(p) {
        const id = Number(p?.id);
        const rawPrice = p?.price ?? 0;
        const price = Number(String(rawPrice).replace(/\s/g, '').replace(/[^\d.-]/g, '')) || 0;

        return {
            id,
            name: p?.name || p?.title || '',
            category: p?.category || 'other',
            price,
            description: p?.description || '',
            image: p?.image || (Array.isArray(p?.images) ? (p.images[0] || '') : '') || 'img/products/bouquet1.jpg',
            status: p?.status || 'active'
        };
    }

    function loadProductsFromLocalStorage() {
        const stored = safeParse(localStorage.getItem(LS_PRODUCTS_KEY) || '[]', []);
        if (!Array.isArray(stored) || stored.length === 0) return [];

        return stored
            .map(normalizeProduct)
            .filter(p => Number.isFinite(p.id) && p.id > 0)
            .filter(p => p.status !== 'inactive');
    }

    function loadOrders() {
        const v = safeParse(localStorage.getItem(LS_ORDERS_KEY) || '[]', []);
        return Array.isArray(v) ? v : [];
    }

    function saveOrders(orders) {
        localStorage.setItem(LS_ORDERS_KEY, JSON.stringify(orders));
    }

    function loadClients() {
        const v = safeParse(localStorage.getItem(LS_CLIENTS_KEY) || '[]', []);
        return Array.isArray(v) ? v : [];
    }

    function saveClients(clients) {
        localStorage.setItem(LS_CLIENTS_KEY, JSON.stringify(clients));
    }

    function upsertClientFromOrder(customer) {
        const phone = String(customer?.phone || '').trim();
        const email = String(customer?.email || '').trim();
        const name = String(customer?.name || '').trim();
        if (!phone && !email) return;

        const clients = loadClients();
        const idx = clients.findIndex(c =>
            (phone && String(c.phone || '').trim() === phone) ||
            (email && String(c.email || '').trim() === email)
        );

        const createdAt = idx >= 0 ? (clients[idx].createdAt || nowIso()) : nowIso();
        const updatedAt = nowIso();

        const next = {
            id: idx >= 0 ? clients[idx].id : Date.now(),
            name,
            phone,
            email,
            city: String(customer?.city || '').trim(),
            address: String(customer?.address || '').trim(),
            createdAt,
            updatedAt,
            ordersCount: idx >= 0 ? Number(clients[idx].ordersCount || 0) + 1 : 1
        };

        if (idx >= 0) clients[idx] = { ...clients[idx], ...next };
        else clients.unshift(next);

        saveClients(clients);
    }

    createApp({
        data() {
            return {
                page: document.body.dataset.page || 'catalog', // catalog | cart | checkout
                loading: false,
                error: '',

                products: [],
                cartItems: loadCart(),

                selectedCategory: 'all',
                sortMode: 'default',

                orderForm: {
                    name: '',
                    phone: '',
                    email: '',
                    city: 'Москва',
                    address: '',
                    deliveryDateTime: '',
                    payment: 'card',
                    comment: ''
                },

                orderResult: null
            };
        },

        computed: {
            categories() {
                const set = new Set(
                    this.products.map(p => String(p.category || '').trim()).filter(Boolean)
                );
                return ['all', ...Array.from(set)];
            },

            filteredProducts() {
                let arr = [...this.products];

                if (this.selectedCategory !== 'all') {
                    arr = arr.filter(p => String(p.category) === String(this.selectedCategory));
                }

                if (this.sortMode === 'priceAsc') arr.sort((a, b) => (a.price || 0) - (b.price || 0));
                if (this.sortMode === 'priceDesc') arr.sort((a, b) => (b.price || 0) - (a.price || 0));
                if (this.sortMode === 'nameAsc') arr.sort((a, b) => String(a.name).localeCompare(String(b.name), 'ru'));

                return arr;
            },

            cartCount() {
                return this.cartItems.reduce((s, x) => s + Number(x.quantity || 0), 0);
            },

            cartSubtotal() {
                return this.cartItems.reduce((sum, item) => {
                    const p = this.getProduct(item.id);
                    return sum + (p ? Number(p.price || 0) * Number(item.quantity || 0) : 0);
                }, 0);
            },

            shippingCost() {
                return this.cartSubtotal >= 3000 ? 0 : (this.cartCount > 0 ? 300 : 0);
            },

            discount() {
                return this.cartSubtotal >= 10000 ? Math.round(this.cartSubtotal * 0.05) : 0;
            },

            total() {
                return Math.max(0, this.cartSubtotal + this.shippingCost - this.discount);
            }
        },

        watch: {
            cartItems: {
                deep: true,
                handler(v) {
                    saveCart(v);
                    syncHeaderCartCount(v);
                }
            }
        },

        methods: {
            async loadProducts() {
                this.loading = true;
                this.error = '';

                // 1) localStorage
                const lsProducts = loadProductsFromLocalStorage();
                if (lsProducts.length) {
                    this.products = lsProducts;
                    this.loading = false;
                    return;
                }

                // 2) API
                try {
                    const res = await fetch('/api/products', { headers: { Accept: 'application/json' } });
                    const data = await res.json();

                    if (Array.isArray(data) && data.length) {
                        this.products = data
                            .map(normalizeProduct)
                            .filter(p => Number.isFinite(p.id) && p.id > 0);
                        return;
                    }
                } catch {
                    this.error = 'Не удалось загрузить товары с сервера — показаны демо-товары (или товары из админки, если они есть).';
                } finally {
                    this.loading = false;
                }

                // 3) demo
                this.products = [
                    { id: 1, name: 'Розы в коробке', price: 2490, category: 'box', image: 'img/products/bouquet1.jpg', description: 'Элегантная композиция из красных роз в стильной коробке', status: 'active' },
                    { id: 2, name: 'Букет с пионами', price: 3890, category: 'wedding', image: 'img/products/bouquet2.jpg', description: 'Нежный свадебный букет с пионами и эустомами', status: 'active' },
                    { id: 3, name: 'Монобукет из тюльпанов', price: 1990, category: 'field', image: 'img/products/bouquet3.jpg', description: 'Яркий букет из желтых тюльпанов с декоративной упаковкой', status: 'active' },
                    { id: 4, name: 'Букет в шляпной коробке', price: 4290, category: 'box', image: 'img/products/bouquet4.jpg', description: 'Роскошный букет из роз и эустом в элегантной шляпной коробке', status: 'active' }
                ];
            },

            getProduct(id) {
                return this.products.find(p => Number(p.id) === Number(id)) || null;
            },

            addToCart(productId) {
                const id = Number(productId);
                if (!id) return;

                const found = this.cartItems.find(x => Number(x.id) === id);
                if (found) found.quantity += 1;
                else this.cartItems.push({ id, quantity: 1 });
            },

            removeFromCart(productId) {
                const id = Number(productId);
                this.cartItems = this.cartItems.filter(x => Number(x.id) !== id);
            },

            changeQty(productId, delta) {
                const id = Number(productId);
                const item = this.cartItems.find(x => Number(x.id) === id);
                if (!item) return;
                item.quantity = Math.max(1, Number(item.quantity || 1) + Number(delta));
            },

            clearCart() {
                this.cartItems = [];
            },

            formatMoney(v) {
                return Number(v || 0).toLocaleString('ru-RU') + ' ₽';
            },

            async placeOrder() {
                this.orderResult = null;

                if (!this.orderForm.name.trim() || !this.orderForm.phone.trim() || !this.orderForm.address.trim()) {
                    alert('Заполните имя, телефон и адрес доставки.');
                    return;
                }

                if (this.cartCount === 0) {
                    alert('Корзина пуста.');
                    return;
                }

                const payload = {
                    customer: { ...this.orderForm },
                    items: this.cartItems.map(i => ({ id: i.id, quantity: i.quantity })),
                    subtotal: this.cartSubtotal,
                    shipping: this.shippingCost,
                    discount: this.discount,
                    total: this.total
                };

                // ВАЖНО: сохраняем в localStorage('orders') для админки
                const localOrder = {
                    id: Date.now(),
                    orderNumber: genOrderNumber(),
                    createdAt: nowIso(),
                    status: 'Новый',
                    ...payload
                };

                const orders = loadOrders();
                orders.unshift(localOrder);
                saveOrders(orders);
                upsertClientFromOrder(payload.customer);

                // Пытаемся отправить на сервер (если он есть)
                try {
                    const res = await fetch('/api/orders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(payload)
                    });

                    const data = await res.json().catch(() => ({}));
                    if (res.ok && data && data.success && data.order) {
                        this.orderResult = data.order;
                        alert(`Заказ оформлен! Номер: ${data.order.orderNumber || localOrder.orderNumber}`);
                    } else {
                        alert(`Заказ оформлен локально! Номер: ${localOrder.orderNumber}`);
                    }
                } catch {
                    alert(`Заказ оформлен локально! Номер: ${localOrder.orderNumber}`);
                }

                this.clearCart();
            }
        },

        async mounted() {
            syncHeaderCartCount(this.cartItems);
            await this.loadProducts();
        }
    }).mount('#app');

})();
