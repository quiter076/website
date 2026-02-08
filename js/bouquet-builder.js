(() => {
    // Набор цветов (можешь менять цены/названия/эмодзи)
    const FLOWERS = [
        { id: 'rose', name: 'Роза', price: 120, icon: '🌹' },
        { id: 'tulip', name: 'Тюльпан', price: 80, icon: '🌷' },
        { id: 'peony', name: 'Пион', price: 180, icon: '🌸' },
        { id: 'lily', name: 'Лилия', price: 160, icon: '🌺' },
        { id: 'chry', name: 'Хризантема', price: 90, icon: '🌼' },
        { id: 'euca', name: 'Эвкалипт', price: 70, icon: '🍃' }
    ];

    const WRAP_PRICE = {
        paper: 150,
        film: 100,
        box: 350,
        none: 0
    };

    const SIZE_MULT = {
        S: 1.0,
        M: 1.10,
        L: 1.20
    };

    const STORAGE_KEY = 'customBouquet';

    const flowersGrid = document.getElementById('flowers-grid');
    const summaryList = document.getElementById('summary-list');
    const totalEl = document.getElementById('total');
    const wrapEl = document.getElementById('wrap');
    const sizeEl = document.getElementById('size');
    const noteEl = document.getElementById('note');
    const clearBtn = document.getElementById('clear');
    const orderBtn = document.getElementById('order');

    const cbBouquet = document.getElementById('cb-bouquet');
    const cbPhone = document.getElementById('cb-phone');

    if (!flowersGrid || !summaryList || !totalEl || !wrapEl || !sizeEl || !noteEl) return;

    const state = loadState();

    renderFlowers();
    syncUIFromState();
    recalcAndRender();

    // События
    wrapEl.addEventListener('change', () => { state.wrap = wrapEl.value; saveState(); recalcAndRender(); });
    sizeEl.addEventListener('change', () => { state.size = sizeEl.value; saveState(); recalcAndRender(); });
    noteEl.addEventListener('input', () => { state.note = noteEl.value; saveState(); recalcAndRender(); });

    clearBtn.addEventListener('click', () => {
        state.items = {};
        state.wrap = 'paper';
        state.size = 'M';
        state.note = '';
        saveState();
        syncUIFromState();
        recalcAndRender();
    });

    orderBtn.addEventListener('click', (e) => {
        e.preventDefault();

        // Заполняем поле "Состав букета" в модалке
        const text = buildBouquetText();
        if (cbBouquet) cbBouquet.value = text;

        // Открываем модалку (в main.js триггеры #order-call-btn / #mobile-order-call,
        // поэтому просто кликаем по #order-call-btn, чтобы использовать существующую логику) [file:13]
        const trigger = document.getElementById('order-call-btn');
        if (trigger) trigger.click();
    });

    // Маска телефона (простая)
    if (cbPhone) {
        cbPhone.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');

            if (value.length > 0 && value[0] !== '7') value = '7' + value;
            value = value.substring(0, 11);

            let out = '';
            if (value.length > 0) out = '+7';
            if (value.length >= 2) out += ' (' + value.substring(1, 4);
            if (value.length >= 5) out += ') ' + value.substring(4, 7);
            if (value.length >= 8) out += '-' + value.substring(7, 9);
            if (value.length >= 10) out += '-' + value.substring(9, 11);

            e.target.value = out;
        });
    }

    function renderFlowers() {
        flowersGrid.innerHTML = FLOWERS.map(f => {
            const qty = state.items[f.id] || 0;
            return `
        <div class="flower-card" data-id="${f.id}">
          <div class="flower-card__img" aria-hidden="true">${f.icon}</div>
          <div class="flower-card__body">
            <div class="flower-card__title">${f.name}</div>
            <div class="flower-card__price">${formatMoney(f.price)} / шт</div>

            <div class="qty" aria-label="Количество">
              <button type="button" class="qty-minus" aria-label="Уменьшить">−</button>
              <input type="number" min="0" step="1" class="qty-input" value="${qty}">
              <button type="button" class="qty-plus" aria-label="Увеличить">+</button>
            </div>
          </div>
        </div>
      `;
        }).join('');

        flowersGrid.querySelectorAll('.flower-card').forEach(card => {
            const id = card.getAttribute('data-id');
            const input = card.querySelector('.qty-input');

            card.querySelector('.qty-minus').addEventListener('click', () => {
                setQty(id, Math.max(0, (state.items[id] || 0) - 1));
                input.value = state.items[id] || 0;
                recalcAndRender();
            });

            card.querySelector('.qty-plus').addEventListener('click', () => {
                setQty(id, (state.items[id] || 0) + 1);
                input.value = state.items[id] || 0;
                recalcAndRender();
            });

            input.addEventListener('input', () => {
                const n = Math.max(0, parseInt(input.value || '0', 10));
                setQty(id, n);
                recalcAndRender();
            });
        });
    }

    function setQty(id, qty) {
        if (qty <= 0) delete state.items[id];
        else state.items[id] = qty;
        saveState();
    }

    function recalcAndRender() {
        // Список
        const lines = FLOWERS
            .filter(f => (state.items[f.id] || 0) > 0)
            .map(f => {
                const q = state.items[f.id];
                const sum = q * f.price;
                return { left: `${f.name} × ${q}`, right: formatMoney(sum) };
            });

        summaryList.innerHTML = lines.length
            ? lines.map(l => `<div class="summary-item"><span>${l.left}</span><span>${l.right}</span></div>`).join('')
            : `<div style="color: var(--light-text); padding: 10px 0;">Выберите цветы слева.</div>`;

        // Итог
        const flowersSum = FLOWERS.reduce((acc, f) => acc + (state.items[f.id] || 0) * f.price, 0);
        const wrapSum = WRAP_PRICE[state.wrap] ?? 0;
        const base = flowersSum + wrapSum;
        const mult = SIZE_MULT[state.size] ?? 1;
        const total = Math.round(base * mult);

        totalEl.textContent = formatMoney(total);

        // Обновим текст в модалке (чтобы всегда был актуальный)
        if (cbBouquet) cbBouquet.value = buildBouquetText();
    }

    function buildBouquetText() {
        const itemsText = FLOWERS
            .filter(f => (state.items[f.id] || 0) > 0)
            .map(f => `${f.name} × ${state.items[f.id]}`)
            .join(', ');

        const wrapName = wrapEl.options[wrapEl.selectedIndex]?.textContent || '—';
        const sizeName = sizeEl.value;

        const note = (state.note || '').trim();
        return [
            `Цветы: ${itemsText || 'не выбраны'}`,
            `Упаковка: ${wrapName}`,
            `Размер: ${sizeName}`,
            note ? `Пожелания: ${note}` : null
        ].filter(Boolean).join('\n');
    }

    function formatMoney(n) {
        return `${Number(n).toLocaleString('ru-RU')} ₽`;
    }

    function loadState() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return { items: {}, wrap: 'paper', size: 'M', note: '' };
            const data = JSON.parse(raw);
            return {
                items: data.items || {},
                wrap: data.wrap || 'paper',
                size: data.size || 'M',
                note: data.note || ''
            };
        } catch {
            return { items: {}, wrap: 'paper', size: 'M', note: '' };
        }
    }

    function saveState() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }

    function syncUIFromState() {
        wrapEl.value = state.wrap || 'paper';
        sizeEl.value = state.size || 'M';
        noteEl.value = state.note || '';
    }
})();
