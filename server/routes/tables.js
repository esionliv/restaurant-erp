const express = require('express');
const { query, run } = require('../config/database');

const router = express.Router();

// 获取桌台列表
router.get('/', async (req, res) => {
  try {
    const { status, area } = req.query;
    let sql = 'SELECT * FROM tables WHERE 1=1';
    let params = [];

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (area) {
      sql += ' AND area = ?';
      params.push(area);
    }

    sql += ' ORDER BY area ASC, name ASC';
    const tables = await query(sql, params);
    res.json(tables);
  } catch (error) {
    console.error('Get tables error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个桌台
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const tables = await query('SELECT * FROM tables WHERE id = ?', [id]);

    if (tables.length === 0) {
      return res.status(404).json({ message: '桌台不存在' });
    }

    res.json(tables[0]);
  } catch (error) {
    console.error('Get table error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加桌台
router.post('/', async (req, res) => {
  try {
    const { name, capacity, area } = req.body;

    if (!name) {
      return res.status(400).json({ message: '请填写桌台名称' });
    }

    const result = await run(
      'INSERT INTO tables (name, capacity, area) VALUES (?, ?, ?)',
      [name, capacity || 4, area || '大厅']
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add table error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改桌台
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, capacity, area, status } = req.body;

    const updates = [];
    const params = [];

    if (name) {
      updates.push('name = ?');
      params.push(name);
    }
    if (capacity !== undefined) {
      updates.push('capacity = ?');
      params.push(capacity);
    }
    if (area) {
      updates.push('area = ?');
      params.push(area);
    }
    if (status) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await run(`UPDATE tables SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update table error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除桌台
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // 检查是否有未完成的订单
    const orders = await query(
      "SELECT COUNT(*) as count FROM orders WHERE table_id = ? AND status NOT IN ('paid', 'cancelled')",
      [id]
    );

    if (orders[0].count > 0) {
      return res.status(400).json({ message: '该桌台有未完成的订单，无法删除' });
    }

    await run('DELETE FROM tables WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete table error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 更新桌台状态
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    await run('UPDATE tables SET status = ? WHERE id = ?', [status, id]);
    res.json({ message: '状态更新成功' });
  } catch (error) {
    console.error('Update table status error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取区域列表
router.get('/meta/areas', async (req, res) => {
  try {
    const areas = await query('SELECT DISTINCT area FROM tables ORDER BY area ASC');
    res.json(areas.map(a => a.area));
  } catch (error) {
    console.error('Get areas error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
