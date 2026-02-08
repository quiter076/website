// Серверная часть на Express
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');

const app = express();
const port = 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '../')));

// Чтение данных из JSON файлов
const readData = (filename) => {
    try {
        const data = fs.readFileSync(path.join(__dirname, 'data', filename), 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error(`Ошибка чтения файла ${filename}:`, err);
        return [];
    }
};

// Запись данных в JSON файлы
const writeData = (filename, data) => {
    try {
        fs.writeFileSync(path.join(__dirname, 'data', filename), JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error(`Ошибка записи файла ${filename}:`, err);
        return false;
    }
};

// API эндпоинты
app.get('/api/products', (req, res) => {
    const products = readData('products.json');
    res.json(products);
});

app.get('/api/products/:id', (req, res) => {
    const products = readData('products.json');
    const product = products.find(p => p.id === parseInt(req.params.id));

    if (product) {
        res.json(product);
    } else {
        res.status(404).json({ message: 'Товар не найден' });
    }
});

app.get('/api/products/category/:category', (req, res) => {
    const products = readData('products.json');
    const category = req.params.category.toLowerCase();

    if (category === 'all' || category === 'все') {
        res.json(products);
    } else {
        const filteredProducts = products.filter(p => p.category.toLowerCase() === category);
        res.json(filteredProducts);
    }
});

app.post('/api/orders', (req, res) => {
    const newOrder = req.body;

    // Генерация уникального ID заказа
    const orders = readData('orders.json');
    newOrder.id = orders.length > 0 ? Math.max(...orders.map(o => o.id)) + 1 : 1;
    newOrder.orderNumber = `FJ-2025-${Date.now().toString().slice(-5)}`;
    newOrder.date = new Date().toISOString();
    newOrder.status = 'new';

    // Сохранение заказа
    orders.push(newOrder);
    writeData('orders.json', orders);

    res.status(201).json({
        success: true,
        order: newOrder
    });
});

app.get('/api/orders', (req, res) => {
    const orders = readData('orders.json');
    res.json(orders);
});

app.get('/api/orders/:id', (req, res) => {
    const orders = readData('orders.json');
    const order = orders.find(o => o.id === parseInt(req.params.id));

    if (order) {
        res.json(order);
    } else {
        res.status(404).json({ message: 'Заказ не найден' });
    }
});

// Админ эндпоинты (для демо - без аутентификации)
app.get('/api/admin/stats', (req, res) => {
    const products = readData('products.json');
    const orders = readData('orders.json');

    // Статистика за последнюю неделю
    const lastWeek = new Date();
    lastWeek.setDate(lastWeek.getDate() - 7);

    const recentOrders = orders.filter(order => {
        const orderDate = new Date(order.date);
        return orderDate >= lastWeek;
    });

    const totalRevenue = recentOrders.reduce((sum, order) => {
        return sum + (order.total || 0);
    }, 0);

    res.json({
        totalProducts: products.length,
        newOrders: recentOrders.length,
        totalRevenue: totalRevenue
    });
});

// Обработка остальных маршрутов
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../index.html'));
});

// Запуск сервера
app.listen(port, () => {
    console.log(`Сервер запущен на http://localhost:${port}`);
    console.log('Доступные эндпоинты:');
    console.log('GET /api/products - получить все товары');
    console.log('GET /api/products/:id - получить товар по ID');
    console.log('GET /api/products/category/:category - получить товары по категории');
    console.log('POST /api/orders - создать новый заказ');
    console.log('GET /api/orders - получить все заказы');
    console.log('GET /api/orders/:id - получить заказ по ID');
    console.log('GET /api/admin/stats - получить статистику для админки');
});