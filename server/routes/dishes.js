const express = require('express');
const { query } = require('../config/database');

const router = express.Router();

// 获取菜品分类列表
router.get('/categories', async (req, res) => {
  try {
    const { type } = req.query;
    let sql = 'SELECT * FROM categories WHERE status = 1';
    let params = [];

    if (type) {
      sql += ' AND type = ?';
      params.push(type);
    }

    sql += ' ORDER BY sort ASC, id ASC';
    const categories = await query(sql, params);
    res.json(categories);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加分类
router.post('/categories', async (req, res) => {
  try {
    const { name, type, parent_id = 0, sort = 0 } = req.body;

    if (!name || !type) {
      return res.status(400).json({ message: '请填写分类名称和类型' });
    }

    const result = await query(
      'INSERT INTO categories (name, type, parent_id, sort) VALUES (?, ?, ?, ?)',
      [name, type, parent_id, sort]
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add category error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改分类
router.put('/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, sort, status } = req.body;

    const updates = [];
    const params = [];

    if (name) {
      updates.push('name = ?');
      params.push(name);
    }
    if (sort !== undefined) {
      updates.push('sort = ?');
      params.push(sort);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await query(`UPDATE categories SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除分类
router.delete('/categories/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // 检查是否有关联菜品
    const dishes = await query('SELECT COUNT(*) as count FROM dishes WHERE category_id = ?', [id]);
    if (dishes[0].count > 0) {
      return res.status(400).json({ message: '该分类下有菜品，无法删除' });
    }

    await query('DELETE FROM categories WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取菜品列表
router.get('/', async (req, res) => {
  try {
    const { category_id, status, keyword } = req.query;
    let sql = 'SELECT d.*, c.name as category_name FROM dishes d LEFT JOIN categories c ON d.category_id = c.id WHERE 1=1';
    let params = [];

    if (category_id) {
      sql += ' AND d.category_id = ?';
      params.push(category_id);
    }
    if (status !== undefined) {
      sql += ' AND d.status = ?';
      params.push(status);
    }
    if (keyword) {
      sql += ' AND (d.name LIKE ? OR d.description LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    sql += ' ORDER BY d.id DESC';
    const dishes = await query(sql, params);
    res.json(dishes);
  } catch (error) {
    console.error('Get dishes error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个菜品
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dishes = await query(
      'SELECT d.*, c.name as category_name FROM dishes d LEFT JOIN categories c ON d.category_id = c.id WHERE d.id = ?',
      [id]
    );

    if (dishes.length === 0) {
      return res.status(404).json({ message: '菜品不存在' });
    }

    res.json(dishes[0]);
  } catch (error) {
    console.error('Get dish error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加菜品
router.post('/', async (req, res) => {
  try {
    const { category_id, name, price, cost, image, description, unit, cooking_time, status } = req.body;

    if (!category_id || !name || !price) {
      return res.status(400).json({ message: '请填写必填项' });
    }

    const result = await query(
      'INSERT INTO dishes (category_id, name, price, cost, image, description, unit, cooking_time, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [category_id, name, price, cost || 0, image, description, unit || '份', cooking_time || 15, status !== undefined ? status : 1]
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add dish error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改菜品
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { category_id, name, price, cost, image, description, unit, cooking_time, status } = req.body;

    const updates = [];
    const params = [];

    if (category_id) {
      updates.push('category_id = ?');
      params.push(category_id);
    }
    if (name) {
      updates.push('name = ?');
      params.push(name);
    }
    if (price !== undefined) {
      updates.push('price = ?');
      params.push(price);
    }
    if (cost !== undefined) {
      updates.push('cost = ?');
      params.push(cost);
    }
    if (image !== undefined) {
      updates.push('image = ?');
      params.push(image);
    }
    if (description !== undefined) {
      updates.push('description = ?');
      params.push(description);
    }
    if (unit) {
      updates.push('unit = ?');
      params.push(unit);
    }
    if (cooking_time !== undefined) {
      updates.push('cooking_time = ?');
      params.push(cooking_time);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await query(`UPDATE dishes SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update dish error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除菜品
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await query('DELETE FROM dishes WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete dish error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 更新菜品状态（上下架）
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    await query('UPDATE dishes SET status = ? WHERE id = ?', [status, id]);
    res.json({ message: '状态更新成功' });
  } catch (error) {
    console.error('Update dish status error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
