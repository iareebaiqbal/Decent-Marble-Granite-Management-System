const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// DATABASE CONNECTION
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'marble_db'
});

db.connect((err) => {
    if (err) console.log('❌ Database Connection Failed!', err);
    else console.log('✅ Connected to MySQL (marble_db)');
});

// ============================================
//                 ROUTES
// ============================================

// 1. LOGIN
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    db.query("SELECT * FROM users WHERE username = ? AND password = ?", [username, password], (err, result) => {
        if (err) return res.send({ error: err });
        if (result.length > 0) res.send(result);
        else res.send({ message: "Wrong username/password" });
    });
});

// 2. GET ALL PRODUCTS
app.get('/products', (req, res) => {
    db.query("SELECT * FROM products", (err, result) => {
        if (err) return res.send({ error: "Error fetching products" });
        res.send(result);
    });
});

// 3. ADD PRODUCT (Includes Duplicate Check + Image + Expense)
app.post('/add-product', (req, res) => {
    const { name, category, price, stock, description, cost_price, image_url } = req.body;

    const checkSql = "SELECT * FROM products WHERE name = ?";
    db.query(checkSql, [name], (err, result) => {
        if (err) return res.send({ error: "Database error" });

        if (result.length > 0) {
            return res.send({ message: "Error: Product already exists!", success: false }); 
        } else {
            const insertSql = "INSERT INTO products (name, category, price, stock, description, image_url) VALUES (?, ?, ?, ?, ?, ?)";
            db.query(insertSql, [name, category, price, stock, description, image_url], (err, result) => {
                if (err) return res.send({ error: "Error saving product" });

                // Expense Logic
                const totalCost = (parseFloat(cost_price) || 0) * (parseInt(stock) || 0);
                if (totalCost > 0) {
                    const insertExp = "INSERT INTO expenses (description, amount) VALUES (?, ?)";
                    db.query(insertExp, [`Stock Purchase: ${name}`, totalCost]);
                }

                res.send({ message: "Product & Expense saved!", success: true });
            });
        }
    });
});

// 4. UPDATE PRODUCT
app.put('/update-product', (req, res) => {
    const { id, name, category, price, stock } = req.body;
    const sql = "UPDATE products SET name = ?, category = ?, price = ?, stock = ? WHERE id = ?";
    db.query(sql, [name, category, price, stock, id], (err, result) => {
        if (err) return res.send({ error: "Error updating product" });
        res.send({ message: "Product updated!" });
    });
});

// 5. DELETE PRODUCT
app.delete('/delete-product/:id', (req, res) => {
    const id = req.params.id;
    const sql = "DELETE FROM products WHERE id = ?";
    db.query(sql, [id], (err, result) => {
        if (err) return res.send({ error: "Error deleting product" });
        res.send({ message: "Product deleted!" });
    });
});

// 6. CLIENTS ROUTES
app.get('/clients', (req, res) => {
    db.query("SELECT * FROM customers", (err, res2) => res.send(res2));
});

app.post('/add-client', (req, res) => {
    const { name, person, phone, email, address } = req.body;
    db.query("INSERT INTO customers (name, person, phone, email, address) VALUES (?, ?, ?, ?, ?)", 
    [name, person, phone, email, address], (err) => res.send({ message: "Client added!" }));
});

app.put('/update-client', (req, res) => {
    const { id, name, person, phone, email, address } = req.body;
    const sql = "UPDATE customers SET name = ?, person = ?, phone = ?, email = ?, address = ? WHERE id = ?";
    db.query(sql, [name, person, phone, email, address, id], (err, result) => {
        if (err) return res.send({ error: "Error updating client" });
        res.send({ message: "Client updated!" });
    });
});

app.delete('/delete-client/:id', (req, res) => {
    const id = req.params.id;
    const sql = "DELETE FROM customers WHERE id = ?";
    db.query(sql, [id], (err, result) => {
        if (err) return res.send({ error: "Error deleting client" });
        res.send({ message: "Client deleted!" });
    });
});

// 7. INVOICE ROUTES (WITH STOCK DEDUCTION)
app.post('/add-invoice', (req, res) => {
    const { client_name, total_amount, items } = req.body;

    const invoiceSql = "INSERT INTO invoices (client_name, total_amount) VALUES (?, ?)";
    
    db.query(invoiceSql, [client_name, total_amount], (err, result) => {
        if (err) return res.send({ error: "Error saving invoice" });

        // DEDUCT STOCK LOGIC
        if (items && items.length > 0) {
            items.forEach(item => {
                if(item.product && item.qty > 0) {
                    const updateStockSql = "UPDATE products SET stock = stock - ? WHERE name = ?";
                    db.query(updateStockSql, [item.qty, item.product]);
                }
            });
        }

        res.send({ message: "Invoice Saved & Stock Updated!" });
    });
});

// 8. RECENT SALES (THIS WAS MISSING!)
app.get('/recent-sales', (req, res) => {
    db.query("SELECT * FROM invoices ORDER BY date DESC LIMIT 5", (err, result) => {
        if(err) return res.send({ error: "Error" });
        res.send(result);
    });
});

// 9. DASHBOARD GRAPH (Zoom Filter)
app.get('/sales-chart', (req, res) => {
    const filter = req.query.filter || 'week';
    let sql = "";

    switch(filter) {
        case 'today':
            sql = "SELECT DATE_FORMAT(date, '%l %p') as name, SUM(total_amount) as sales FROM invoices WHERE DATE(date) = CURDATE() GROUP BY HOUR(date) ORDER BY date ASC";
            break;
        case 'month':
            sql = "SELECT DATE_FORMAT(date, '%d %b') as name, SUM(total_amount) as sales FROM invoices WHERE MONTH(date) = MONTH(CURDATE()) AND YEAR(date) = YEAR(CURDATE()) GROUP BY DATE(date) ORDER BY date ASC";
            break;
        case 'year':
            sql = "SELECT DATE_FORMAT(date, '%b') as name, SUM(total_amount) as sales FROM invoices WHERE YEAR(date) = YEAR(CURDATE()) GROUP BY MONTH(date) ORDER BY date ASC";
            break;
        default: // week
            sql = "SELECT DATE_FORMAT(date, '%a') as name, SUM(total_amount) as sales FROM invoices WHERE date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY) GROUP BY DATE(date) ORDER BY date ASC";
    }
    
    db.query(sql, (err, result) => res.send(result || []));
});

// 10. DASHBOARD STATS (Revenue Filter)
app.get('/dashboard-stats', (req, res) => {
    const filter = req.query.filter || 'total';
    let dateCondition = "";
    
    switch(filter) {
        case 'today': dateCondition = "WHERE DATE(date) = CURDATE()"; break;
        case 'week': dateCondition = "WHERE YEARWEEK(date, 1) = YEARWEEK(CURDATE(), 1)"; break;
        case 'month': dateCondition = "WHERE MONTH(date) = MONTH(CURDATE()) AND YEAR(date) = YEAR(CURDATE())"; break;
        case 'year': dateCondition = "WHERE YEAR(date) = YEAR(CURDATE())"; break;
        default: dateCondition = ""; 
    }

    const q1 = `SELECT SUM(total_amount) as revenue FROM invoices ${dateCondition}`;
    const q2 = "SELECT SUM(stock) as total_stock FROM products";
    const q3 = "SELECT COUNT(*) as total_clients FROM customers";

    db.query(q1, (err, data1) => {
        db.query(q2, (err, data2) => {
            db.query(q3, (err, data3) => {
                res.send({
                    revenue: data1[0].revenue || 0,
                    stock: data2[0].total_stock || 0,
                    clients: data3[0].total_clients || 0
                });
            });
        });
    });
});

// 11. FINANCIAL REPORTS
app.get('/financial-stats', (req, res) => {
    const filter = req.query.filter || 'monthly';
    let dateFmt = "%b"; 
    let groupBy = "MONTH(date)";
    
    if (filter === 'daily') { dateFmt = "%d %b"; groupBy = "DATE(date)"; }
    if (filter === 'weekly') { dateFmt = "Week %u"; groupBy = "WEEK(date)"; }
    if (filter === 'yearly') { dateFmt = "%Y"; groupBy = "YEAR(date)"; }

    const incomeSql = `SELECT DATE_FORMAT(date, '${dateFmt}') as name, SUM(total_amount) as income FROM invoices GROUP BY ${groupBy}`;
    const expenseSql = `SELECT DATE_FORMAT(date, '${dateFmt}') as name, SUM(amount) as expense FROM expenses GROUP BY ${groupBy}`;
    const totalIncSql = "SELECT SUM(total_amount) as total FROM invoices";
    const totalExpSql = "SELECT SUM(amount) as total FROM expenses";

    db.query(totalIncSql, (err, incTotal) => {
        db.query(totalExpSql, (err, expTotal) => {
            db.query(incomeSql, (err, incChart) => {
                db.query(expenseSql, (err, expChart) => {
                    const mergedChart = [];
                    incChart.forEach(item => {
                        mergedChart.push({ name: item.name, income: item.income, expense: 0 });
                    });
                    expChart.forEach(item => {
                        const existing = mergedChart.find(x => x.name === item.name);
                        if (existing) existing.expense = item.expense;
                        else mergedChart.push({ name: item.name, income: 0, expense: item.expense });
                    });
                    mergedChart.sort((a,b) => a.name.localeCompare(b.name));

                    res.send({
                        summary: {
                            income: incTotal[0].total || 0,
                            expense: expTotal[0].total || 0,
                            profit: (incTotal[0].total || 0) - (expTotal[0].total || 0)
                        },
                        chart: mergedChart
                    });
                });
            });
        });
    });
});

app.listen(3001, () => {
    console.log("SERVER RUNNING ON PORT 3001");
});