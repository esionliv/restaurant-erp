-- 智选饭店ERP管理系统 - 数据库初始化脚本
-- 创建数据库
CREATE DATABASE IF NOT EXISTS restaurant_erp DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE restaurant_erp;

-- ==================== 用户与权限相关表 ====================

-- 角色表
CREATE TABLE IF NOT EXISTS roles (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '角色名称',
    description VARCHAR(255) COMMENT '角色描述',
    permissions JSON COMMENT '权限列表',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='角色表';

-- 用户表
CREATE TABLE IF NOT EXISTS users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE COMMENT '用户名',
    password VARCHAR(255) NOT NULL COMMENT '密码',
    name VARCHAR(50) NOT NULL COMMENT '姓名',
    role_id INT NOT NULL COMMENT '角色ID',
    phone VARCHAR(20) COMMENT '手机号',
    avatar VARCHAR(255) COMMENT '头像',
    status TINYINT DEFAULT 1 COMMENT '状态: 0禁用 1正常',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- ==================== 基础数据表 ====================

-- 分类表（菜品分类、库房分类）
CREATE TABLE IF NOT EXISTS categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '分类名称',
    type ENUM('dish', 'inventory') NOT NULL COMMENT '类型: dish菜品 inventory库存',
    parent_id INT DEFAULT 0 COMMENT '父分类ID',
    sort INT DEFAULT 0 COMMENT '排序',
    status TINYINT DEFAULT 1 COMMENT '状态: 0禁用 1正常',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (parent_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='分类表';

-- 菜品表
CREATE TABLE IF NOT EXISTS dishes (
    id INT PRIMARY KEY AUTO_INCREMENT,
    category_id INT NOT NULL COMMENT '分类ID',
    name VARCHAR(100) NOT NULL COMMENT '菜品名称',
    price DECIMAL(10,2) NOT NULL COMMENT '价格',
    cost DECIMAL(10,2) DEFAULT 0 COMMENT '成本',
    image VARCHAR(255) COMMENT '图片',
    description VARCHAR(500) COMMENT '描述',
    unit VARCHAR(20) DEFAULT '份' COMMENT '单位',
    cooking_time INT DEFAULT 15 COMMENT '制作时间(分钟)',
    status TINYINT DEFAULT 1 COMMENT '状态: 0售罄 1在售',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='菜品表';

-- 桌台表
CREATE TABLE IF NOT EXISTS tables (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '桌台名称',
    capacity INT DEFAULT 4 COMMENT '容纳人数',
    area VARCHAR(50) COMMENT '区域',
    status ENUM('free', 'occupied', 'reserved') DEFAULT 'free' COMMENT '状态: free空闲 occupied占用 reserved预订',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='桌台表';

-- ==================== 营业相关表 ====================

-- 订单表
CREATE TABLE IF NOT EXISTS orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_no VARCHAR(50) NOT NULL UNIQUE COMMENT '订单号',
    table_id INT COMMENT '桌台ID',
    user_id INT NOT NULL COMMENT '下单人ID',
    member_id INT COMMENT '会员ID',
    status ENUM('pending', 'cooking', 'served', 'paid', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    total DECIMAL(10,2) DEFAULT 0 COMMENT '总价',
    discount DECIMAL(10,2) DEFAULT 0 COMMENT '折扣',
    actual_total DECIMAL(10,2) DEFAULT 0 COMMENT '实收金额',
    remark VARCHAR(500) COMMENT '备注',
    people_count INT DEFAULT 1 COMMENT '用餐人数',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    paid_at TIMESTAMP NULL COMMENT '支付时间',
    FOREIGN KEY (table_id) REFERENCES tables(id),
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (member_id) REFERENCES members(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单表';

-- 订单明细表
CREATE TABLE IF NOT EXISTS order_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL COMMENT '订单ID',
    dish_id INT NOT NULL COMMENT '菜品ID',
    dish_name VARCHAR(100) COMMENT '菜品名称(冗余)',
    quantity INT NOT NULL DEFAULT 1 COMMENT '数量',
    price DECIMAL(10,2) NOT NULL COMMENT '单价',
    subtotal DECIMAL(10,2) NOT NULL COMMENT '小计',
    status ENUM('pending', 'cooking', 'served', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    remark VARCHAR(200) COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (dish_id) REFERENCES dishes(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='订单明细表';

-- ==================== 库存相关表 ====================

-- 库存表
CREATE TABLE IF NOT EXISTS inventory (
    id INT PRIMARY KEY AUTO_INCREMENT,
    item_name VARCHAR(100) NOT NULL COMMENT '物品名称',
    category_id INT COMMENT '分类ID',
    quantity DECIMAL(10,2) DEFAULT 0 COMMENT '数量',
    unit VARCHAR(20) DEFAULT '个' COMMENT '单位',
    cost DECIMAL(10,2) DEFAULT 0 COMMENT '成本价',
    min_stock DECIMAL(10,2) DEFAULT 0 COMMENT '最低库存',
    location VARCHAR(100) COMMENT '存放位置',
    status TINYINT DEFAULT 1 COMMENT '状态: 0停用 1正常',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='库存表';

-- 库存日志表
CREATE TABLE IF NOT EXISTS inventory_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    item_id INT NOT NULL COMMENT '物品ID',
    type ENUM('in', 'out', 'adjust', 'check') NOT NULL COMMENT '类型: in入库 out出库 adjust调整 check盘点',
    quantity DECIMAL(10,2) NOT NULL COMMENT '数量(正数入库/调整增加, 负数出库/调整减少)',
    before_quantity DECIMAL(10,2) NOT NULL COMMENT '变动前数量',
    after_quantity DECIMAL(10,2) NOT NULL COMMENT '变动后数量',
    operator_id INT NOT NULL COMMENT '操作人ID',
    remark VARCHAR(500) COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES inventory(id),
    FOREIGN KEY (operator_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='库存日志表';

-- ==================== 采购相关表 ====================

-- 供应商表
CREATE TABLE IF NOT EXISTS suppliers (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL COMMENT '供应商名称',
    contact VARCHAR(50) COMMENT '联系人',
    phone VARCHAR(20) COMMENT '电话',
    address VARCHAR(255) COMMENT '地址',
    status TINYINT DEFAULT 1 COMMENT '状态: 0停用 1正常',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='供应商表';

-- 采购订单表
CREATE TABLE IF NOT EXISTS purchase_orders (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_no VARCHAR(50) NOT NULL UNIQUE COMMENT '采购单号',
    supplier_id INT NOT NULL COMMENT '供应商ID',
    user_id INT NOT NULL COMMENT '采购人ID',
    status ENUM('pending', 'confirmed', 'received', 'cancelled') DEFAULT 'pending' COMMENT '状态',
    total DECIMAL(10,2) DEFAULT 0 COMMENT '总价',
    remark VARCHAR(500) COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    received_at TIMESTAMP NULL COMMENT '入库时间',
    FOREIGN KEY (supplier_id) REFERENCES suppliers(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='采购订单表';

-- 采购明细表
CREATE TABLE IF NOT EXISTS purchase_items (
    id INT PRIMARY KEY AUTO_INCREMENT,
    order_id INT NOT NULL COMMENT '采购订单ID',
    item_id INT NOT NULL COMMENT '物品ID',
    quantity DECIMAL(10,2) NOT NULL COMMENT '数量',
    price DECIMAL(10,2) NOT NULL COMMENT '单价',
    subtotal DECIMAL(10,2) NOT NULL COMMENT '小计',
    received_quantity DECIMAL(10,2) DEFAULT 0 COMMENT '实收数量',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES purchase_orders(id),
    FOREIGN KEY (item_id) REFERENCES inventory(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='采购明细表';

-- ==================== 财务相关表 ====================

-- 交易记录表
CREATE TABLE IF NOT EXISTS transactions (
    id INT PRIMARY KEY AUTO_INCREMENT,
    type ENUM('income', 'expense') NOT NULL COMMENT '类型: income收入 expense支出',
    amount DECIMAL(10,2) NOT NULL COMMENT '金额',
    order_id INT COMMENT '订单ID',
    payment_method ENUM('cash', 'wechat', 'alipay', 'card', 'member') DEFAULT 'cash' COMMENT '支付方式',
    category VARCHAR(50) COMMENT '科目',
    operator_id INT NOT NULL COMMENT '操作人ID',
    remark VARCHAR(500) COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (operator_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='交易记录表';

-- ==================== 会员相关表 ====================

-- 会员表
CREATE TABLE IF NOT EXISTS members (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL COMMENT '姓名',
    phone VARCHAR(20) NOT NULL UNIQUE COMMENT '手机号',
    gender ENUM('male', 'female', 'other') COMMENT '性别',
    points INT DEFAULT 0 COMMENT '积分',
    balance DECIMAL(10,2) DEFAULT 0 COMMENT '余额',
    level INT DEFAULT 1 COMMENT '等级',
    birthday DATE COMMENT '生日',
    status TINYINT DEFAULT 1 COMMENT '状态: 0禁用 1正常',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='会员表';

-- 会员日志表
CREATE TABLE IF NOT EXISTS member_logs (
    id INT PRIMARY KEY AUTO_INCREMENT,
    member_id INT NOT NULL COMMENT '会员ID',
    type ENUM('recharge', 'consume', 'gift', 'adjust') NOT NULL COMMENT '类型',
    amount DECIMAL(10,2) DEFAULT 0 COMMENT '金额变动',
    points INT DEFAULT 0 COMMENT '积分变动',
    order_id INT COMMENT '订单ID',
    remark VARCHAR(500) COMMENT '备注',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (member_id) REFERENCES members(id),
    FOREIGN KEY (order_id) REFERENCES orders(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='会员日志表';

-- ==================== 初始化数据 ====================

-- 插入角色数据
INSERT INTO roles (id, name, description, permissions) VALUES
(1, 'admin', '管理员', '["all"]'),
(2, 'manager', '店长', '["dashboard","orders","dishes","tables","inventory","purchase","finance","users","members","settings"]'),
(3, 'chef', '厨师', '["kitchen"]'),
(4, 'waiter', '服务员', '["orders","tables"]'),
(5, 'cashier', '收银员', '["orders","tables","finance"]'),
(6, 'purchaser', '采购员', '["purchase","inventory"]');

-- 插入管理员用户 (密码: admin123)
INSERT INTO users (id, username, password, name, role_id, phone) VALUES
(1, 'admin', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iAt6Z5EH', '系统管理员', 1, '13800138000'),
(2, 'manager', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iAt6Z5EH', '张店长', 2, '13800138001'),
(3, 'chef', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iAt6Z5EH', '李厨师', 3, '13800138002'),
(4, 'waiter', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iAt6Z5EH', '王服务员', 4, '13800138003'),
(5, 'cashier', '$2a$10$N.zmdr9k7uOCQb376NoUnuTJ8iAt6Z5EHsM8lE9lBOsl7iAt6Z5EH', '赵收银', 5, '13800138004');

-- 插入菜品分类
INSERT INTO categories (id, name, type, sort) VALUES
(1, '热菜', 'dish', 1),
(2, '凉菜', 'dish', 2),
(3, '主食', 'dish', 3),
(4, '饮品', 'dish', 4),
(5, '汤类', 'dish', 5);

-- 插入菜品
INSERT INTO dishes (category_id, name, price, cost, unit, cooking_time, description) VALUES
(1, '红烧肉', 58.00, 25.00, '份', 25, '精选五花肉，慢火红烧'),
(1, '糖醋排骨', 48.00, 20.00, '份', 20, '酸甜可口，外酥里嫩'),
(1, '宫保鸡丁', 38.00, 15.00, '份', 15, '经典川菜，麻辣鲜香'),
(1, '清蒸鲈鱼', 68.00, 35.00, '份', 20, '新鲜鲈鱼，清蒸保持原味'),
(2, '凉拌黄瓜', 12.00, 3.00, '份', 5, '清脆爽口'),
(2, '皮蛋豆腐', 15.00, 5.00, '份', 5, '经典凉菜'),
(2, '拍黄瓜', 10.00, 2.00, '份', 3, '爽口小菜'),
(3, '白米饭', 3.00, 1.00, '份', 5, '东北大米'),
(3, '炒饭', 15.00, 5.00, '份', 10, '蛋炒饭'),
(3, '面条', 12.00, 4.00, '份', 8, '汤面'),
(4, '可乐', 5.00, 2.00, '瓶', 1, '冰镇可乐'),
(4, '雪碧', 5.00, 2.00, '瓶', 1, '冰镇雪碧'),
(4, '橙汁', 8.00, 3.00, '杯', 2, '鲜榨橙汁'),
(5, '紫菜蛋花汤', 10.00, 3.00, '份', 8, '清淡鲜美'),
(5, '西红柿鸡蛋汤', 12.00, 4.00, '份', 8, '经典汤品');

-- 插入桌台
INSERT INTO tables (name, capacity, area) VALUES
('A01', 4, '大厅'),
('A02', 4, '大厅'),
('A03', 6, '大厅'),
('A04', 8, '大厅'),
('B01', 2, '包间'),
('B02', 4, '包间'),
('B03', 6, '包间'),
('B04', 10, '包间');

-- 插入库存分类
INSERT INTO categories (id, name, type, sort) VALUES
(10, '肉类', 'inventory', 1),
(11, '蔬菜', 'inventory', 2),
(12, '调料', 'inventory', 3),
(13, '酒水', 'inventory', 4);

-- 插入库存物品
INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES
('五花肉', 10, 20.00, '斤', 15.00, 10.00, '冷藏'),
('排骨', 10, 15.00, '斤', 20.00, 8.00, '冷藏'),
('鸡胸肉', 10, 12.00, '斤', 12.00, 5.00, '冷藏'),
('鲈鱼', 10, 8.00, '斤', 25.00, 3.00, '海鲜池'),
('黄瓜', 11, 30.00, '斤', 2.00, 10.00, '蔬菜区'),
('西红柿', 11, 25.00, '斤', 3.00, 8.00, '蔬菜区'),
('鸡蛋', 11, 100.00, '个', 0.50, 50.00, '冷藏'),
('食用油', 12, 10.00, '桶', 30.00, 3.00, '调料区'),
('盐', 12, 20.00, '袋', 2.00, 5.00, '调料区'),
('可乐', 13, 50.00, '瓶', 2.00, 20.00, '饮料区'),
('雪碧', 13, 50.00, '瓶', 2.00, 20.00, '饮料区'),
('大米', 12, 100.00, '斤', 2.00, 30.00, '主食区');

-- 插入供应商
INSERT INTO suppliers (name, contact, phone, address) VALUES
('新鲜蔬菜配送', '刘师傅', '13900139001', '蔬菜批发市场A区12号'),
('肉类批发中心', '陈老板', '13900139002', '肉类批发市场B区5号'),
('海鲜批发市场', '黄老板', '13900139003', '海鲜批发市场C区8号'),
('饮料批发商', '周老板', '13900139004', '饮料批发市场D区3号');

-- 插入会员
INSERT INTO members (name, phone, gender, points, balance, level) VALUES
('张三', '13912345601', 'male', 500, 200.00, 2),
('李四', '13912345602', 'female', 1200, 500.00, 3),
('王五', '13912345603', 'male', 200, 100.00, 1);
