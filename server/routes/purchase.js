const express = require('express');
const { query, run } = require('../config/database');

const router = express.Router();

// 生成采购单号
const generateOrderNo = () => {
  const date = new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `PO${y}${m}${d}${random}`;
};

// 获取供应商列表
router.get('/suppliers', async (req, res) => {
  try {
    const { status } = req.query;
    let sql = 'SELECT * FROM suppliers WHERE 1=1';
    let params = [];

    if (status !== undefined) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY id DESC';
    const suppliers = await query(sql, params);
    res.json(suppliers);
  } catch (error) {
    console.error('Get suppliers error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加供应商
router.post('/suppliers', async (req, res) => {
  try {
    const { name, contact, phone, address } = req.body;

    if (!name) {
      return res.status(400).json({ message: '请填写供应商名称' });
    }

    const result = await run(
      'INSERT INTO suppliers (name, contact, phone, address) VALUES (?, ?, ?, ?)',
      [name, contact || '', phone || '', address || '']
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add supplier error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改供应商
router.put('/suppliers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, contact, phone, address, status } = req.body;

    const updates = [];
    const params = [];

    if (name) {
      updates.push('name = ?');
      params.push(name);
    }
    if (contact !== undefined) {
      updates.push('contact = ?');
      params.push(contact);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(phone);
    }
    if (address !== undefined) {
      updates.push('address = ?');
      params.push(address);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await run(`UPDATE suppliers SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update supplier error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除供应商
router.delete('/suppliers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await run('DELETE FROM suppliers WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete supplier error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取采购订单列表
router.get('/orders', async (req, res) => {
  try {
    const { status, supplier_id, start_date, end_date } = req.query;
    let sql = `SELECT po.*, s.name as supplier_name, u.name as user_name
               FROM purchase_orders po
               LEFT JOIN suppliers s ON po.supplier_id = s.id
               LEFT JOIN users u ON po.user_id = u.id
               WHERE 1=1`;
    let params = [];

    if (status) {
      sql += ' AND po.status = ?';
      params.push(status);
    }
    if (supplier_id) {
      sql += ' AND po.supplier_id = ?';
      params.push(supplier_id);
    }
    if (start_date) {
      sql += ' AND DATE(po.created_at) >= ?';
      params.push(start_date);
    }
    if (end_date) {
      sql += ' AND DATE(po.created_at) <= ?';
      params.push(end_date);
    }

    sql += ' ORDER BY po.created_at DESC';
    const orders = await query(sql, params);
    res.json(orders);
  } catch (error) {
    console.error('Get purchase orders error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个采购订单
router.get('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const orders = await query(`
      SELECT po.*, s.name as supplier_name, u.name as user_name
      FROM purchase_orders po
      LEFT JOIN suppliers s ON po.supplier_id = s.id
      LEFT JOIN users u ON po.user_id = u.id
      WHERE po.id = ?
    `, [id]);

    if (orders.length === 0) {
      return res.status(404).json({ message: '采购订单不存在' });
    }

    const order = orders[0];
    const items = await query(`
      SELECT pi.*, i.item_name, i.unit
      FROM purchase_items pi
      LEFT JOIN inventory i ON pi.item_id = i.id
      WHERE pi.order_id = ?
    `, [id]);

    res.json({ ...order, items });
  } catch (error) {
    console.error('Get purchase order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 创建采购订单
router.post('/orders', async (req, res) => {
  try {
    const { supplier_id, user_id, remark, items } = req.body;

    if (!supplier_id || !user_id || !items || items.length === 0) {
      return res.status(400).json({ message: '请填写必填项' });
    }

    // 计算总价
    let total = 0;
    for (const item of items) {
      total += item.price * item.quantity;
    }

    // 创建采购订单
    const orderNo = generateOrderNo();
    const result = await run(
      'INSERT INTO purchase_orders (order_no, supplier_id, user_id, total, remark) VALUES (?, ?, ?, ?, ?)',
      [orderNo, supplier_id, user_id, total, remark || '']
    );

    const orderId = result.lastID;

    // 添加采购明细
    for (const item of items) {
      const subtotal = item.price * item.quantity;
      await run(
        'INSERT INTO purchase_items (order_id, item_id, quantity, price, subtotal) VALUES (?, ?, ?, ?, ?)',
        [orderId, item.item_id, item.quantity, item.price, subtotal]
      );
    }

    res.json({ id: orderId, order_no: orderNo, message: '采购订单创建成功' });
  } catch (error) {
    console.error('Create purchase order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 确认采购订单
router.patch('/orders/:id/confirm', async (req, res) => {
  try {
    const { id } = req.params;
    await run('UPDATE purchase_orders SET status = ? WHERE id = ?', ['confirmed', id]);
    res.json({ message: '订单已确认' });
  } catch (error) {
    console.error('Confirm purchase order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 入库（完成采购订单）
router.post('/orders/:id/receive', async (req, res) => {
  try {
    const { id } = req.params;

    // 获取采购订单详情
    const orders = await query('SELECT * FROM purchase_orders WHERE id = ?', [id]);
    if (orders.length === 0) {
      return res.status(404).json({ message: '采购订单不存在' });
    }

    if (orders[0].status !== 'confirmed') {
      return res.status(400).json({ message: '只能入库已确认的订单' });
    }

    // 获取采购明细
    const items = await query('SELECT * FROM purchase_items WHERE order_id = ?', [id]);

    // 入库
    for (const item of items) {
      // 更新库存
      await run(
        'UPDATE inventory SET quantity = quantity + ?, cost = ? WHERE id = ?',
        [item.quantity, item.price, item.item_id]
      );

      // 更新入库数量
      await run(
        'UPDATE purchase_items SET received_quantity = ? WHERE id = ?',
        [item.quantity, item.id]
      );

      // 记录库存日志
      const inv = await query('SELECT quantity FROM inventory WHERE id = ?', [item.item_id]);
      await run(
        'INSERT INTO inventory_logs (item_id, type, quantity, before_quantity, after_quantity, operator_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [item.item_id, 'in', item.quantity, inv[0].quantity - item.quantity, inv[0].quantity, req.user.id, `采购入库 - 订单${orders[0].order_no}`]
      );
    }

    // 更新订单状态
    await run(
      'UPDATE purchase_orders SET status = ?, received_at = DATETIME("now") WHERE id = ?',
      ['received', id]
    );

    res.json({ message: '入库成功' });
  } catch (error) {
    console.error('Receive purchase order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 取消采购订单
router.delete('/orders/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const orders = await query('SELECT status FROM purchase_orders WHERE id = ?', [id]);
    if (orders.length === 0) {
      return res.status(404).json({ message: '采购订单不存在' });
    }

    if (orders[0].status !== 'pending') {
      return res.status(400).json({ message: '只能取消待处理的订单' });
    }

    await run('UPDATE purchase_orders SET status = ? WHERE id = ?', ['cancelled', id]);
    res.json({ message: '订单已取消' });
  } catch (error) {
    console.error('Cancel purchase order error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
