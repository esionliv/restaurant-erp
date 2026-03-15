const express = require('express');
const { query, run } = require('../config/database');

const router = express.Router();

// 获取库存列表
router.get('/', async (req, res) => {
  try {
    const { category_id, keyword, low_stock } = req.query;
    let sql = `SELECT i.*, c.name as category_name
               FROM inventory i
               LEFT JOIN categories c ON i.category_id = c.id
               WHERE i.status = 1`;
    let params = [];

    if (category_id) {
      sql += ' AND i.category_id = ?';
      params.push(category_id);
    }
    if (keyword) {
      sql += ' AND (i.item_name LIKE ? OR i.location LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }
    if (low_stock === 'true') {
      sql += ' AND i.quantity <= i.min_stock';
    }

    sql += ' ORDER BY i.id DESC';
    const inventory = await query(sql, params);
    res.json(inventory);
  } catch (error) {
    console.error('Get inventory error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个库存物品
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const inventory = await query(`
      SELECT i.*, c.name as category_name
      FROM inventory i
      LEFT JOIN categories c ON i.category_id = c.id
      WHERE i.id = ?
    `, [id]);

    if (inventory.length === 0) {
      return res.status(404).json({ message: '库存物品不存在' });
    }

    res.json(inventory[0]);
  } catch (error) {
    console.error('Get inventory item error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加库存物品
router.post('/', async (req, res) => {
  try {
    const { item_name, category_id, quantity, unit, cost, min_stock, location } = req.body;

    if (!item_name) {
      return res.status(400).json({ message: '请填写物品名称' });
    }

    const result = await run(
      'INSERT INTO inventory (item_name, category_id, quantity, unit, cost, min_stock, location) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [item_name, category_id || null, quantity || 0, unit || '个', cost || 0, min_stock || 0, location || '']
    );

    // 如果有初始数量，记录入库日志
    if (quantity > 0) {
      await run(
        'INSERT INTO inventory_logs (item_id, type, quantity, before_quantity, after_quantity, operator_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [result.lastID, 'in', quantity, 0, quantity, req.user.id, '初始入库']
      );
    }

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add inventory error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改库存物品
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { item_name, category_id, unit, cost, min_stock, location, status } = req.body;

    const updates = [];
    const params = [];

    if (item_name) {
      updates.push('item_name = ?');
      params.push(item_name);
    }
    if (category_id !== undefined) {
      updates.push('category_id = ?');
      params.push(category_id);
    }
    if (unit) {
      updates.push('unit = ?');
      params.push(unit);
    }
    if (cost !== undefined) {
      updates.push('cost = ?');
      params.push(cost);
    }
    if (min_stock !== undefined) {
      updates.push('min_stock = ?');
      params.push(min_stock);
    }
    if (location !== undefined) {
      updates.push('location = ?');
      params.push(location);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await run(`UPDATE inventory SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update inventory error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除库存物品
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await run('DELETE FROM inventory WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete inventory error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 入库
router.post('/in', async (req, res) => {
  try {
    const { item_id, quantity, remark } = req.body;

    if (!item_id || !quantity || quantity <= 0) {
      return res.status(400).json({ message: '请填写正确的入库数量' });
    }

    // 获取当前数量
    const items = await query('SELECT quantity FROM inventory WHERE id = ?', [item_id]);
    if (items.length === 0) {
      return res.status(404).json({ message: '库存物品不存在' });
    }

    const beforeQuantity = items[0].quantity;
    const afterQuantity = beforeQuantity + quantity;

    // 更新库存
    await run(
      'UPDATE inventory SET quantity = quantity + ? WHERE id = ?',
      [quantity, item_id]
    );

    // 记录日志
    await run(
      'INSERT INTO inventory_logs (item_id, type, quantity, before_quantity, after_quantity, operator_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [item_id, 'in', quantity, beforeQuantity, afterQuantity, req.user.id, remark || '入库']
    );

    res.json({ message: '入库成功' });
  } catch (error) {
    console.error('Inventory in error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 出库
router.post('/out', async (req, res) => {
  try {
    const { item_id, quantity, remark } = req.body;

    if (!item_id || !quantity || quantity <= 0) {
      return res.status(400).json({ message: '请填写正确的出库数量' });
    }

    // 获取当前数量
    const items = await query('SELECT quantity FROM inventory WHERE id = ?', [item_id]);
    if (items.length === 0) {
      return res.status(404).json({ message: '库存物品不存在' });
    }

    if (items[0].quantity < quantity) {
      return res.status(400).json({ message: '库存不足' });
    }

    const beforeQuantity = items[0].quantity;
    const afterQuantity = beforeQuantity - quantity;

    // 更新库存
    await run(
      'UPDATE inventory SET quantity = quantity - ? WHERE id = ?',
      [quantity, item_id]
    );

    // 记录日志
    await run(
      'INSERT INTO inventory_logs (item_id, type, quantity, before_quantity, after_quantity, operator_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [item_id, 'out', -quantity, beforeQuantity, afterQuantity, req.user.id, remark || '出库']
    );

    res.json({ message: '出库成功' });
  } catch (error) {
    console.error('Inventory out error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 盘点
router.post('/check', async (req, res) => {
  try {
    const { item_id, quantity, remark } = req.body;

    if (!item_id || quantity === undefined) {
      return res.status(400).json({ message: '请填写盘点数量' });
    }

    // 获取当前数量
    const items = await query('SELECT quantity FROM inventory WHERE id = ?', [item_id]);
    if (items.length === 0) {
      return res.status(404).json({ message: '库存物品不存在' });
    }

    const beforeQuantity = items[0].quantity;
    const changeQuantity = quantity - beforeQuantity;

    // 更新库存
    await run(
      'UPDATE inventory SET quantity = ? WHERE id = ?',
      [quantity, item_id]
    );

    // 记录日志
    await run(
      'INSERT INTO inventory_logs (item_id, type, quantity, before_quantity, after_quantity, operator_id, remark) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [item_id, 'check', changeQuantity, beforeQuantity, quantity, req.user.id, remark || '盘点调整']
    );

    res.json({ message: '盘点成功' });
  } catch (error) {
    console.error('Inventory check error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取库存日志
router.get('/logs', async (req, res) => {
  try {
    const { item_id, type, start_date, end_date } = req.query;
    let sql = `SELECT il.*, i.item_name, u.name as operator_name
               FROM inventory_logs il
               LEFT JOIN inventory i ON il.item_id = i.id
               LEFT JOIN users u ON il.operator_id = u.id
               WHERE 1=1`;
    let params = [];

    if (item_id) {
      sql += ' AND il.item_id = ?';
      params.push(item_id);
    }
    if (type) {
      sql += ' AND il.type = ?';
      params.push(type);
    }
    if (start_date) {
      sql += ' AND DATE(il.created_at) >= ?';
      params.push(start_date);
    }
    if (end_date) {
      sql += ' AND DATE(il.created_at) <= ?';
      params.push(end_date);
    }

    sql += ' ORDER BY il.created_at DESC LIMIT 100';
    const logs = await query(sql, params);
    res.json(logs);
  } catch (error) {
    console.error('Get inventory logs error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取低库存预警
router.get('/alerts', async (req, res) => {
  try {
    const alerts = await query(`
      SELECT i.*, c.name as category_name
      FROM inventory i
      LEFT JOIN categories c ON i.category_id = c.id
      WHERE i.status = 1 AND i.quantity <= i.min_stock
      ORDER BY (i.min_stock - i.quantity) DESC
    `);
    res.json(alerts);
  } catch (error) {
    console.error('Get alerts error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
