const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, '../../database/restaurant.db');
const db = new sqlite3.Database(dbPath);

// 简单的 Promise 封装
const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ changes: this.changes, lastID: this.lastID });
    });
  });
};

const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// 初始化数据库表
const initDatabase = async () => {
  // 创建所有表
  await dbRun(`CREATE TABLE IF NOT EXISTS roles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT,
    permissions TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    role_id INTEGER NOT NULL,
    phone TEXT,
    avatar TEXT,
    status INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    parent_id INTEGER DEFAULT 0,
    sort INTEGER DEFAULT 0,
    status INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS dishes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    price REAL NOT NULL,
    cost REAL DEFAULT 0,
    image TEXT,
    description TEXT,
    unit TEXT DEFAULT '份',
    cooking_time INTEGER DEFAULT 15,
    status INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS tables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    capacity INTEGER DEFAULT 4,
    area TEXT,
    status TEXT DEFAULT 'free',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT UNIQUE NOT NULL,
    table_id INTEGER,
    user_id INTEGER NOT NULL,
    member_id INTEGER,
    status TEXT DEFAULT 'pending',
    total REAL DEFAULT 0,
    discount REAL DEFAULT 0,
    actual_total REAL DEFAULT 0,
    remark TEXT,
    people_count INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    paid_at DATETIME
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    dish_id INTEGER NOT NULL,
    dish_name TEXT,
    quantity INTEGER NOT NULL DEFAULT 1,
    price REAL NOT NULL,
    subtotal REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    remark TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_name TEXT NOT NULL,
    category_id INTEGER,
    quantity REAL DEFAULT 0,
    unit TEXT DEFAULT '个',
    cost REAL DEFAULT 0,
    min_stock REAL DEFAULT 0,
    location TEXT,
    status INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS inventory_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    quantity REAL NOT NULL,
    before_quantity REAL NOT NULL,
    after_quantity REAL NOT NULL,
    operator_id INTEGER NOT NULL,
    remark TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact TEXT,
    phone TEXT,
    address TEXT,
    status INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS purchase_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT UNIQUE NOT NULL,
    supplier_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    status TEXT DEFAULT 'pending',
    total REAL DEFAULT 0,
    remark TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    received_at DATETIME
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS purchase_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    quantity REAL NOT NULL,
    price REAL NOT NULL,
    subtotal REAL NOT NULL,
    received_quantity REAL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    amount REAL NOT NULL,
    order_id INTEGER,
    payment_method TEXT DEFAULT 'cash',
    category TEXT,
    operator_id INTEGER NOT NULL,
    remark TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    gender TEXT,
    points INTEGER DEFAULT 0,
    balance REAL DEFAULT 0,
    level INTEGER DEFAULT 1,
    birthday DATE,
    status INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await dbRun(`CREATE TABLE IF NOT EXISTS member_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL,
    type TEXT NOT NULL,
    amount REAL DEFAULT 0,
    points INTEGER DEFAULT 0,
    order_id INTEGER,
    remark TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // 插入初始数据
  await insertInitialData();
};

const insertInitialData = async () => {
  // 检查是否已有数据
  const row = await dbGet("SELECT COUNT(*) as count FROM roles");
  if (row.count > 0) return;

  const hashedPassword = bcrypt.hashSync('admin123', 10);

  // 角色
  await dbRun("INSERT INTO roles (name, description, permissions) VALUES ('admin', '管理员', '[\"all\"]')");
  await dbRun("INSERT INTO roles (name, description, permissions) VALUES ('manager', '店长', '[\"dashboard\",\"orders\",\"dishes\",\"tables\",\"inventory\",\"purchase\",\"finance\",\"users\",\"members\"]')");
  await dbRun("INSERT INTO roles (name, description, permissions) VALUES ('chef', '厨师', '[\"kitchen\"]')");
  await dbRun("INSERT INTO roles (name, description, permissions) VALUES ('waiter', '服务员', '[\"orders\",\"tables\"]')");
  await dbRun("INSERT INTO roles (name, description, permissions) VALUES ('cashier', '收银员', '[\"orders\",\"tables\",\"finance\"]')");
  await dbRun("INSERT INTO roles (name, description, permissions) VALUES ('purchaser', '采购员', '[\"purchase\",\"inventory\"]')");

  // 用户
  await dbRun("INSERT INTO users (username, password, name, role_id, phone) VALUES (?, ?, ?, ?, ?)", ['admin', hashedPassword, '系统管理员', 1, '13800138000']);
  await dbRun("INSERT INTO users (username, password, name, role_id, phone) VALUES (?, ?, ?, ?, ?)", ['manager', hashedPassword, '张店长', 2, '13800138001']);
  await dbRun("INSERT INTO users (username, password, name, role_id, phone) VALUES (?, ?, ?, ?, ?)", ['chef', hashedPassword, '李厨师', 3, '13800138002']);
  await dbRun("INSERT INTO users (username, password, name, role_id, phone) VALUES (?, ?, ?, ?, ?)", ['waiter', hashedPassword, '王服务员', 4, '13800138003']);
  await dbRun("INSERT INTO users (username, password, name, role_id, phone) VALUES (?, ?, ?, ?, ?)", ['cashier', hashedPassword, '赵收银', 5, '13800138004']);

  // 菜品分类
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['热菜', 'dish', 1]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['凉菜', 'dish', 2]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['主食', 'dish', 3]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['饮品', 'dish', 4]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['汤类', 'dish', 5]);

  // 菜品
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [1, '红烧肉', 58.00, 25.00, '份', 25, '精选五花肉，慢火红烧']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [1, '糖醋排骨', 48.00, 20.00, '份', 20, '酸甜可口，外酥里嫩']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [1, '宫保鸡丁', 38.00, 15.00, '份', 15, '经典川菜，麻辣鲜香']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [1, '清蒸鲈鱼', 68.00, 35.00, '份', 20, '新鲜鲈鱼，清蒸保持原味']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [2, '凉拌黄瓜', 12.00, 3.00, '份', 5, '清脆爽口']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [2, '皮蛋豆腐', 15.00, 5.00, '份', 5, '经典凉菜']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [3, '白米饭', 3.00, 1.00, '份', 5, '东北大米']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [3, '炒饭', 15.00, 5.00, '份', 10, '蛋炒饭']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [4, '可乐', 5.00, 2.00, '瓶', 1, '冰镇可乐']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [4, '雪碧', 5.00, 2.00, '瓶', 1, '冰镇雪碧']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [5, '紫菜蛋花汤', 10.00, 3.00, '份', 8, '清淡鲜美']);
  await dbRun("INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES (?, ?, ?, ?, ?, ?, ?)", [5, '西红柿鸡蛋汤', 12.00, 4.00, '份', 8, '经典汤品']);

  // 桌台
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['A01', 4, '大厅']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['A02', 4, '大厅']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['A03', 6, '大厅']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['A04', 8, '大厅']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['B01', 2, '包间']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['B02', 4, '包间']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['B03', 6, '包间']);
  await dbRun("INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)", ['B04', 10, '包间']);

  // 库存分类
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['肉类', 'inventory', 1]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['蔬菜', 'inventory', 2]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['调料', 'inventory', 3]);
  await dbRun("INSERT INTO categories (name, type, sort) VALUES (?, ?, ?)", ['酒水', 'inventory', 4]);

  // 库存物品
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['五花肉', 6, 20, '斤', 15, 10, '冷藏']);
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['排骨', 6, 15, '斤', 20, 8, '冷藏']);
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['黄瓜', 7, 30, '斤', 2, 10, '蔬菜区']);
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['西红柿', 7, 25, '斤', 3, 8, '蔬菜区']);
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['鸡蛋', 7, 100, '个', 0.5, 50, '冷藏']);
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['可乐', 9, 50, '瓶', 2, 20, '饮料区']);
  await dbRun("INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)", ['雪碧', 9, 50, '瓶', 2, 20, '饮料区']);

  // 供应商
  await dbRun("INSERT INTO suppliers (name, contact, phone, address) VALUES (?, ?, ?, ?)", ['新鲜蔬菜配送', '刘师傅', '13900139001', '蔬菜批发市场A区12号']);
  await dbRun("INSERT INTO suppliers (name, contact, phone, address) VALUES (?, ?, ?, ?)", ['肉类批发中心', '陈老板', '13900139002', '肉类批发市场B区5号']);
  await dbRun("INSERT INTO suppliers (name, contact, phone, address) VALUES (?, ?, ?, ?)", ['饮料批发商', '周老板', '13900139004', '饮料批发市场D区3号']);

  // 会员
  await dbRun("INSERT INTO members (name, phone, gender, points, balance, level) VALUES (?, ?, ?, ?, ?, ?)", ['张三', '13912345601', 'male', 500, 200, 2]);
  await dbRun("INSERT INTO members (name, phone, gender, points, balance, level) VALUES (?, ?, ?, ?, ?, ?)", ['李四', '13912345602', 'female', 1200, 500, 3]);
  await dbRun("INSERT INTO members (name, phone, gender, points, balance, level) VALUES (?, ?, ?, ?, ?, ?)", ['王五', '13912345603', 'male', 200, 100, 1]);

  console.log('Initial data inserted');
};

// 封装数据库操作
const query = (sql, params = []) => {
  if (sql.trim().toUpperCase().startsWith('SELECT')) {
    return dbAll(sql, params);
  } else {
    return dbRun(sql, params);
  }
};

const get = (sql, params = []) => {
  return dbGet(sql, params);
};

const run = (sql, params = []) => {
  return dbRun(sql, params);
};

module.exports = { db, query, get, run, initDatabase };
