/* main.js — единый файл интерактива (без библиотек) */
(function () {
    'use strict';

    const qs = (sel, root = document) => root.querySelector(sel);
    const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    // ---------- Utils ----------
    function lockScroll(lock) {
        document.body.style.overflow = lock ? 'hidden' : 'auto';
    }

    function showNotification(message) {
        const el = document.createElement('div');
        el.className = 'notification show';
        el.textContent = message;
        document.body.appendChild(el);
        setTimeout(() => el.remove(), 3000);
    }

    function safeJsonParse(str, fallback) {
        try {
            const v = JSON.parse(str);
            return v ?? fallback;
        } catch {
            return fallback;
        }
    }

    // ---------- Admin products (fallback) ----------
    // ВАЖНО: catalog.html у тебя на Vue (есть #app и v-for) [file:36]
    // Этот код НЕ ломает Vue: он рендерит товары из localStorage только если Vue не отрисовал карточки.
    function renderCatalogFromLocalStorageFallback() {
        const app = qs('#app');
        if (!app) return;

        // если Vue уже отрисовал товары — ничего не трогаем
        if (qs('.product-card', app)) return;

        const products = safeJsonParse(localStorage.getItem('products') || '[]', []);
        if (!Array.isArray(products) || products.length === 0) return;

        const grid = qs('.products-grid', app);
        if (!grid) return;

        const active = products.filter(p => (p.status || 'active') !== 'inactive');

        grid.innerHTML = active.map(p => {
            const id = p.id ?? Date.now();
            const title = p.name || p.title || '';
            const price = p.price || '';
            const img = (p.images && p.images[0]) ? p.images[0] : (p.image || '');

            return `
        <article class="product-card">
          <div class="product-img">
            <img src="${img}" alt="${title}">
            <button class="quick-view-btn" data-product-id="${id}" type="button">Быстрый просмотр</button>
          </div>
          <h3 class="product-title">${title}</h3>
          <p class="product-desc">${p.description || ''}</p>
          <p class="product-price">${price}</p>
          <button class="add-to-cart-btn" type="button" data-product-id="${id}">В корзину</button>
        </article>
      `;
        }).join('');
    }

    // ---------- Slider ----------
    class Slider {
        constructor(container) {
            this.container = container;
            this.slidesWrap = qs('.slides', container);
            this.slides = qsa('.slide', container);
            this.prevBtn = qs('.prev-slide', container);
            this.nextBtn = qs('.next-slide', container);
            this.dots = qsa('.dot', container);
            this.counterCurrent = qs('.current-slide', container);
            this.counterTotal = qs('.total-slides', container);
            this.current = 0;
            this.total = this.slides.length;
            this.isDragging = false;
            this.startX = 0;
            this.autoTimer = null;
            this.init();
        }

        init() {
            if (!this.total) return;

            if (this.counterTotal) this.counterTotal.textContent = String(this.total);
            this.render();

            if (this.prevBtn) this.prevBtn.addEventListener('click', () => this.prev());
            if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.next());

            this.dots.forEach((dot, idx) => {
                dot.addEventListener('click', () => this.go(idx));
                dot.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        this.go(idx);
                    }
                });
            });

            if (this.slidesWrap) {
                const onStart = (e) => {
                    this.isDragging = true;
                    this.startX = e.touches ? e.touches[0].clientX : e.clientX;
                };

                const onMove = (e) => {
                    if (!this.isDragging) return;
                    const x = e.touches ? e.touches[0].clientX : e.clientX;
                    const diff = this.startX - x;

                    if (Math.abs(diff) > 50) {
                        this.isDragging = false;
                        diff > 0 ? this.next() : this.prev();
                    }
                };

                const onEnd = () => (this.isDragging = false);

                this.slidesWrap.addEventListener('mousedown', onStart);
                this.slidesWrap.addEventListener('touchstart', onStart, { passive: true });
                document.addEventListener('mousemove', onMove);
                document.addEventListener('touchmove', onMove, { passive: true });
                document.addEventListener('mouseup', onEnd);
                document.addEventListener('touchend', onEnd);

                this.slidesWrap.addEventListener('selectstart', (e) => e.preventDefault());
            }

            this.startAuto();
        }

        startAuto() {
            this.stopAuto();
            this.autoTimer = setInterval(() => this.next(), 5000);
        }

        stopAuto() {
            if (this.autoTimer) clearInterval(this.autoTimer);
            this.autoTimer = null;
        }

        render() {
            this.slides.forEach((s, idx) => s.classList.toggle('active', idx === this.current));
            this.dots.forEach((d, idx) => d.classList.toggle('active', idx === this.current));
            if (this.counterCurrent) this.counterCurrent.textContent = String(this.current + 1);
        }

        go(idx) {
            this.current = (idx + this.total) % this.total;
            this.render();
            this.startAuto();
        }

        next() { this.go(this.current + 1); }
        prev() { this.go(this.current - 1); }
    }

    // ---------- Modal (callback) ----------
    class Modal {
        constructor(overlaySel, modalSel, openTriggersSel) {
            this.overlay = qs(overlaySel);
            this.modal = this.overlay ? qs(modalSel, this.overlay) : null;
            this.closeBtn = this.modal ? qs('.modal-close', this.modal) : null;
            this.openTriggers = qsa(openTriggersSel);
            this.init();
        }

        init() {
            if (!this.overlay || !this.modal) return;

            this.openTriggers.forEach((t) => {
                t.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.open();
                });
            });

            if (this.closeBtn) this.closeBtn.addEventListener('click', () => this.close());

            this.overlay.addEventListener('click', (e) => {
                if (e.target === this.overlay) this.close();
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.overlay.getAttribute('aria-hidden') === 'false') {
                    this.close();
                }
            });
        }

        open() {
            this.overlay.style.display = 'flex';
            this.overlay.setAttribute('aria-hidden', 'false');
            lockScroll(true);

            const firstInput = qs('input, select, button, textarea', this.modal);
            if (firstInput) setTimeout(() => firstInput.focus(), 50);
        }

        close() {
            this.overlay.style.display = 'none';
            this.overlay.setAttribute('aria-hidden', 'true');
            lockScroll(false);
        }
    }

    // ---------- Mobile menu ----------
    class MobileMenu {
        constructor(menuSel, toggleSel, closeSel) {
            this.menu = qs(menuSel);
            this.toggleBtn = qs(toggleSel);
            this.closeBtn = qs(closeSel);
            this.init();
        }

        init() {
            if (!this.menu || !this.toggleBtn || !this.closeBtn) return;

            this.toggleBtn.addEventListener('click', () => this.open());
            this.closeBtn.addEventListener('click', () => this.close());
            qsa('a', this.menu).forEach((a) => a.addEventListener('click', () => this.close()));

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && this.menu.getAttribute('aria-hidden') === 'false') {
                    this.close();
                }
            });
        }

        open() {
            this.menu.style.transform = 'translateX(0)';
            this.menu.setAttribute('aria-hidden', 'false');
            this.toggleBtn.setAttribute('aria-expanded', 'true');
            lockScroll(true);
        }

        close() {
            this.menu.style.transform = 'translateX(100%)';
            this.menu.setAttribute('aria-hidden', 'true');
            this.toggleBtn.setAttribute('aria-expanded', 'false');
            lockScroll(false);
        }
    }

    // ---------- Image viewer (делегирование, чтобы работало с Vue v-for) ----------
    class ImageViewer {
        constructor() {
            this.overlay = qs('.image-modal-overlay');
            this.modalImage = this.overlay ? qs('.modal-image', this.overlay) : null;
            this.closeBtn = this.overlay ? qs('.image-modal-close', this.overlay) : null;
            this.prevBtn = this.overlay ? qs('.image-prev', this.overlay) : null;
            this.nextBtn = this.overlay ? qs('.image-next', this.overlay) : null;
            this.images = [];
            this.index = 0;
            this.init();
        }

        init() {
            if (!this.overlay || !this.modalImage) return;

            document.addEventListener('click', (e) => {
                const img = e.target.closest('.product-img img');
                if (!img) return;

                e.preventDefault();
                const all = qsa('.product-img img');
                this.images = all.map((i) => ({ src: i.src, alt: i.alt || '' }));
                this.index = Math.max(0, all.indexOf(img));
                this.open();
            });

            if (this.closeBtn) this.closeBtn.addEventListener('click', () => this.close());
            if (this.prevBtn) this.prevBtn.addEventListener('click', () => this.prev());
            if (this.nextBtn) this.nextBtn.addEventListener('click', () => this.next());

            this.overlay.addEventListener('click', (e) => {
                if (e.target === this.overlay) this.close();
            });

            document.addEventListener('keydown', (e) => {
                if (this.overlay.getAttribute('aria-hidden') !== 'false') return;
                if (e.key === 'Escape') this.close();
                if (e.key === 'ArrowLeft') this.prev();
                if (e.key === 'ArrowRight') this.next();
            });
        }

        open() {
            if (!this.images.length) return;
            this.render();
            this.overlay.style.display = 'flex';
            this.overlay.setAttribute('aria-hidden', 'false');
            lockScroll(true);
        }

        close() {
            this.overlay.style.display = 'none';
            this.overlay.setAttribute('aria-hidden', 'true');
            lockScroll(false);
        }

        render() {
            const img = this.images[this.index];
            if (!img) return;
            this.modalImage.src = img.src;
            this.modalImage.alt = img.alt;
        }

        next() {
            if (!this.images.length) return;
            this.index = (this.index + 1) % this.images.length;
            this.render();
        }

        prev() {
            if (!this.images.length) return;
            this.index = (this.index - 1 + this.images.length) % this.images.length;
            this.render();
        }
    }

    // ---------- Scroll to top ----------
    class ScrollToTop {
        constructor(btnSel) {
            this.btn = qs(btnSel);
            this.init();
        }

        init() {
            if (!this.btn) return;

            window.addEventListener('scroll', () => {
                if (window.pageYOffset > 300) {
                    this.btn.style.opacity = '1';
                    this.btn.style.visibility = 'visible';
                } else {
                    this.btn.style.opacity = '0';
                    this.btn.style.visibility = 'hidden';
                }
            });

            this.btn.addEventListener('click', (e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }
    }

    // ---------- Cart (делегирование, чтобы работало с Vue/динамическими карточками) ----------
    class Cart {
        constructor() {
            this.items = safeJsonParse(localStorage.getItem('cartItems') || '[]', []);
            if (!Array.isArray(this.items)) this.items = [];
            this.updateCount();
            this.init();
        }

        init() {
            document.addEventListener('click', (e) => {
                const btn = e.target.closest('.add-to-cart-btn[data-product-id]');
                if (!btn) return;

                const id = Number(btn.getAttribute('data-product-id'));
                if (!id) return;

                this.add(id);

                btn.textContent = 'В корзине ✓';
                btn.disabled = true;
                setTimeout(() => {
                    btn.textContent = 'В корзину';
                    btn.disabled = false;
                }, 1200);
            });
        }

        add(id) {
            const found = this.items.find((x) => Number(x.id) === id);
            if (found) found.quantity += 1;
            else this.items.push({ id, quantity: 1 });

            localStorage.setItem('cartItems', JSON.stringify(this.items));
            this.updateCount();
            showNotification('Товар добавлен в корзину!');
        }

        updateCount() {
            const total = this.items.reduce((s, x) => s + Number(x.quantity || 0), 0);
            qsa('.cart-count').forEach(el => el.textContent = String(total));
        }
    }

    // ---------- Accessibility ----------
    class AccessibilityMode {
        constructor() {
            this.btn = document.createElement('button');
            this.btn.className = 'accessibility-toggle';
            this.btn.setAttribute('aria-label', 'Включить режим для слабовидящих');
            this.btn.type = 'button';
            this.btn.textContent = 'A+';
            this.init();
        }

        init() {
            document.body.appendChild(this.btn);
            this.btn.addEventListener('click', () => {
                document.body.classList.toggle('accessibility-mode');
                const on = document.body.classList.contains('accessibility-mode');
                this.btn.setAttribute('aria-label', on ? 'Выключить режим для слабовидящих' : 'Включить режим для слабовидящих');
                this.btn.textContent = on ? 'A-' : 'A+';
            });
        }
    }

    // ---------- Quick view (одна реализация, делегирование) ----------
    class QuickView {
        constructor() {
            this.overlay = document.getElementById('quick-view-overlay');
            if (!this.overlay) return;

            this.closeBtn = this.overlay.querySelector('.quick-view-close');
            this.imgEl = this.overlay.querySelector('.quick-view-image');
            this.titleEl = this.overlay.querySelector('.quick-view-title');
            this.priceEl = this.overlay.querySelector('.quick-view-price');
            this.addBtn = this.overlay.querySelector('.quick-view-add');
            this.currentCard = null;

            this.init();
        }

        init() {
            document.addEventListener('click', (e) => {
                const btn = e.target.closest('.quick-view-btn');
                if (!btn) return;

                e.preventDefault();
                const card = btn.closest('.product-card');
                if (!card) return;

                this.openFromCard(card);
            });

            this.closeBtn?.addEventListener('click', (e) => {
                e.preventDefault();
                this.close();
            });

            this.overlay.addEventListener('click', (e) => {
                if (e.target === this.overlay) this.close();
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') this.close();
            });

            this.addBtn?.addEventListener('click', (e) => {
                e.preventDefault();
                if (!this.currentCard) return;
                const addToCart = this.currentCard.querySelector('.add-to-cart-btn');
                if (addToCart) addToCart.click();
                this.close();
            });
        }

        openFromCard(card) {
            const img = card.querySelector('.product-img img');
            const title = card.querySelector('.product-title');
            const price = card.querySelector('.product-price');

            this.currentCard = card;
            this.imgEl.src = img ? img.src : '';
            this.imgEl.alt = title ? title.textContent.trim() : 'Товар';
            this.titleEl.textContent = title ? title.textContent.trim() : '';
            this.priceEl.textContent = price ? price.textContent.trim() : '';

            this.overlay.classList.add('active');
            this.overlay.setAttribute('aria-hidden', 'false');
            lockScroll(true);
        }

        close() {
            if (!this.overlay.classList.contains('active')) return;

            this.overlay.classList.remove('active');
            this.overlay.setAttribute('aria-hidden', 'true');
            lockScroll(false);

            this.currentCard = null;
            this.imgEl.src = '';
            this.imgEl.alt = '';
            this.titleEl.textContent = '';
            this.priceEl.textContent = '';
        }
    }

    // ---------- Callback form helpers ----------
    function initCallbackForm() {
        const callbackForm = qs('#callback-form');
        if (!callbackForm) return;

        callbackForm.addEventListener('submit', (e) => {
            e.preventDefault();
            alert('Спасибо! Мы скоро вам перезвоним.');

            const overlay = qs('.modal-overlay');
            if (overlay) {
                overlay.style.display = 'none';
                overlay.setAttribute('aria-hidden', 'true');
            }

            lockScroll(false);
            callbackForm.reset();
        });

        // Маска телефона: поддерживаем разные id (у тебя встречались разные варианты) [file:37]
        const phoneInput =
            qs('#cb-phone', callbackForm) ||
            qs('#phone', callbackForm) ||
            qs('input[type="tel"]', callbackForm);

        if (!phoneInput) return;

        phoneInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');

            if (value.length > 0 && value[0] !== '7') value = '7' + value;

            let formatted = '';
            if (value.length > 0) {
                formatted = '+7';
                if (value.length > 1) formatted += ' (' + value.substring(1, 4);
                if (value.length >= 5) formatted += ') ' + value.substring(4, 7);
                if (value.length >= 8) formatted += '-' + value.substring(7, 9);
                if (value.length >= 10) formatted += '-' + value.substring(9, 11);
            }

            e.target.value = formatted;
        });

        phoneInput.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' && phoneInput.value === '+7') {
                e.preventDefault();
                phoneInput.value = '';
            }
        });
    }

    // ---------- Init ----------
    document.addEventListener('DOMContentLoaded', () => {
        // Если Vue почему-то не смонтировался — подстрахуемся и покажем товары из админки (localStorage) [file:36]
        renderCatalogFromLocalStorageFallback();

        const slider = qs('.slider-container');
        if (slider) new Slider(slider);

        new Modal('.modal-overlay', '.modal', '#order-call-btn, #mobile-order-call');
        new MobileMenu('#mobile-menu', '.menu-toggle', '.mobile-menu-close');

        new ImageViewer();
        new ScrollToTop('.scroll-to-top');
        new QuickView();

        // Корзина: работает и на обычных страницах, и на Vue-каталоге (делегирование)
        new Cart();

        new AccessibilityMode();
        initCallbackForm();
    });

})();
