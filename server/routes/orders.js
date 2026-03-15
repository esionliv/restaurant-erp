const express = require('express');
const { query, run } = require('../config/database');

const router = express.Router();

// 生成订单号
const generateOrderNo = () => {
  const date = new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `ORD${y}${m}${d}${random}`;
};

// 获取订单列表
router.get('/', async (req, res) => {
  try {
    const { status, table_id, date, user_id } = req.query;
    let sql = `SELECT o.*, t.name as table_name, u.name as user_name, m.name as member_name
               FROM orders o
               LEFT JOIN tables t ON o.table_id = t.id
               LEFT JOIN users u ON o.user_id = u.id
               LEFT JOIN members m ON o.member_id = m.id
               WHERE 1=1`;
    let params = [];

    if (status) {
      sql += ' AND o.status = ?';
      params.push(status);
    }
    if (table_id) {
      sql += ' AND o.table_id = ?';
      params.push(table_id);
    }
    if (user_id) {
      sql += ' AND o.user_id = ?';
      params.push(user_id);
    }
    if (date) {
      sql += ' AND DATE(o.created_at) = ?';
      params.push(date);
    }

    sql += ' ORDER BY o.created_at DESC';
    const orders = await query(sql, params);
    res.json(orders);
  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取今日订单统计
router.get('/today-stats', async (req, res) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN status = 'paid' THEN actual_total ELSE 0 END) as total_income,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_orders
      FROM orders
      WHERE DATE(created_at) = DATE('now')
    `);
    res.json(stats[0]);
  } catch (error) {
    console.error('Get today stats error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个订单
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const orders = await query(`
      SELECT o.*, t.name as table_name, u.name as user_name, m.name as member_name
      FROM orders o
      LEFT JOIN tables t ON o.table_id = t.id
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN members m ON o.member_id = m.id
      WHERE o.id = ?
    `, [id]);

    if (orders.length === 0) {
      return res.status(404).json({ message: '订单不存在' });
    }

    const order = orders[0];
    const items = await query(`
      SELECT oi.*, d.image as dish_image
      FROM order_items oi
      LEFT JOIN dishes d ON oi.dish_id = d.id
      WHERE oi.order_id = ?
    `, [id]);

    res.json({ ...order, items });
  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 创建订单
router.post('/', async (req, res) => {
  try {
    const { table_id, user_id, member_id, people_count, remark, items } = req.body;

    if (!table_id || !user_id || !items || items.length === 0) {
      return res.status(400).json({ message: '请填写必填项' });
    }

    // 检查桌台状态
    const tables = await query('SELECT * FROM tables WHERE id = ?', [table_id]);
    if (tables.length === 0) {
      return res.status(400).json({ message: '桌台不存在' });
    }

    if (tables[0].status === 'occupied') {
      return res.status(400).json({ message: '桌台已被占用' });
    }

    // 计算订单总价
    let total = 0;
    for (const item of items) {
      const dishes = await query('SELECT price FROM dishes WHERE id = ?', [item.dish_id]);
      if (dishes.length > 0) {
        total += dishes[0].price * item.quantity;
      }
    }

    // 创建订单
    const orderNo = generateOrderNo();
    const result = await run(
      'INSERT INTO orders (order_no, table_id, user_id, member_id, people_count, remark, total) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [orderNo, table_id, user_id, member_id || null, people_count || 1, remark || '', total]
    );

    const orderId = result.lastID;

    // 添加订单明细
    for (const item of items) {
      const dishes = await query('SELECT name, price FROM dishes WHERE id = ?', [item.dish_id]);
      if (dishes.length > 0) {
        const subtotal = dishes[0].price * item.quantity;
        await run(
          'INSERT INTO order_items (order_id, dish_id, dish_name, quantity, price, subtotal, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [orderId, item.dish_id, dishes[0].name, item.quantity, dishes[0].price, subtotal, item.remark || '']
        );
      }
    }

    // 更新桌台状态
    await run('UPDATE tables SET status = ? WHERE id = ?', ['occupied', table_id]);

    res.json({ id: orderId, order_no: orderNo, message: '订单创建成功' });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加菜品到订单
router.post('/:id/items', async (req, res) => {
  try {
    const { id } = req.params;
    const { dish_id, quantity, remark } = req.body;

    if (!dish_id || !quantity) {
      return res.status(400).json({ message: '请填写菜品和数量' });
    }

    // 获取菜品信息
    const dishes = await query('SELECT name, price FROM dishes WHERE id = ?', [dish_id]);
    if (dishes.length === 0) {
      return res.status(400).json({ message: '菜品不存在' });
    }

    const subtotal = dishes[0].price * quantity;

    // 添加订单明细
    const result = await run(
      'INSERT INTO order_items (order_id, dish_id, dish_name, quantity, price, subtotal, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [id, dish_id, dishes[0].name, quantity, dishes[0].price, subtotal, remark || '']
    );

    // 更新订单总价
    await run('UPDATE orders SET total = total + ? WHERE id = ?', [subtotal, id]);

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add item error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 更新订单状态
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status, discount = 0, payment_method } = req.body;

    const orders = await query('SELECT * FROM orders WHERE id = ?', [id]);
    if (orders.length === 0) {
      return res.status(404).json({ message: '订单不存在' });
    }

    const order = orders[0];

    // 如果是结账
    if (status === 'paid') {
      const actualTotal = order.total - discount;
      await run(
        'UPDATE orders SET status = ?, discount = ?, actual_total = ?, paid_at = DATETIME("now") WHERE id = ?',
        [status, discount, actualTotal, id]
      );

      // 记录交易
      await run(
        'INSERT INTO transactions (type, amount, order_id, payment_method, operator_id) VALUES (?, ?, ?, ?, ?)',
        ['income', actualTotal, id, payment_method || 'cash', req.user.id]
      );

      // 释放桌台
      if (order.table_id) {
        await run('UPDATE tables SET status = ? WHERE id = ?', ['free', order.table_id]);
      }

      // 如果是会员消费，记录积分
      if (order.member_id) {
        const points = Math.floor(actualTotal);
        await run(
          'UPDATE members SET points = points + ? WHERE id = ?',
          [points, order.member_id]
        );
        await run(
          'INSERT INTO member_logs (member_id, type, amount, points, order_id, remark) VALUES (?, ?, ?, ?, ?, ?)',
          [order.member_id, 'consume', actualTotal, points, id, '消费获得积分']
        );
      }
    } else {
      await run('UPDATE orders SET status = ? WHERE id = ?', [status, id]);
    }

    res.json({ message: '状态更新成功' });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 取消订单
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const orders = await query('SELECT * FROM orders WHERE id = ?', [id]);
    if (orders.length === 0) {
      return res.status(404).json({ message: '订单不存在' });
    }

    const order = orders[0];

    if (order.status !== 'pending') {
      return res.status(400).json({ message: '只能取消待处理的订单' });
    }

    // 更新订单状态
    await run('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', id]);

    // 释放桌台
    if (order.table_id) {
      await run('UPDATE tables SET status = ? WHERE id = ?', ['free', order.table_id]);
    }

    res.json({ message: '订单已取消' });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
