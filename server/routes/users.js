const express = require('express');
const bcrypt = require('bcryptjs');
const { query, run } = require('../config/database');

const router = express.Router();

// 获取用户列表
router.get('/', async (req, res) => {
  try {
    const { role_id, status, keyword } = req.query;
    let sql = `SELECT u.id, u.username, u.name, u.role_id, u.phone, u.avatar, u.status, u.created_at, r.name as role_name
               FROM users u
               LEFT JOIN roles r ON u.role_id = r.id
               WHERE 1=1`;
    let params = [];

    if (role_id) {
      sql += ' AND u.role_id = ?';
      params.push(role_id);
    }
    if (status !== undefined) {
      sql += ' AND u.status = ?';
      params.push(status);
    }
    if (keyword) {
      sql += ' AND (u.name LIKE ? OR u.username LIKE ? OR u.phone LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
    }

    sql += ' ORDER BY u.id DESC';
    const users = await query(sql, params);
    res.json(users);
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个用户
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const users = await query(`
      SELECT u.id, u.username, u.name, u.role_id, u.phone, u.avatar, u.status, u.created_at, r.name as role_name
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      WHERE u.id = ?
    `, [id]);

    if (users.length === 0) {
      return res.status(404).json({ message: '用户不存在' });
    }

    res.json(users[0]);
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加用户
router.post('/', async (req, res) => {
  try {
    const { username, password, name, role_id, phone } = req.body;

    if (!username || !password || !name || !role_id) {
      return res.status(400).json({ message: '请填写必填项' });
    }

    // 检查用户名是否已存在
    const existing = await query('SELECT id FROM users WHERE username = ?', [username]);
    if (existing.length > 0) {
      return res.status(400).json({ message: '用户名已存在' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await run(
      'INSERT INTO users (username, password, name, role_id, phone) VALUES (?, ?, ?, ?, ?)',
      [username, hashedPassword, name, role_id, phone || '']
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add user error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改用户
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, role_id, phone, avatar, status } = req.body;

    const updates = [];
    const params = [];

    if (name) {
      updates.push('name = ?');
      params.push(name);
    }
    if (role_id) {
      updates.push('role_id = ?');
      params.push(role_id);
    }
    if (phone !== undefined) {
      updates.push('phone = ?');
      params.push(phone);
    }
    if (avatar !== undefined) {
      updates.push('avatar = ?');
      params.push(avatar);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 重置密码
router.patch('/:id/reset-password', async (req, res) => {
  try {
    const { id } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ message: '请填写新密码' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await run('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id]);

    res.json({ message: '密码重置成功' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除用户
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // 不能删除自己
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ message: '不能删除当前登录用户' });
    }

    await run('DELETE FROM users WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取角色列表
router.get('/meta/roles', async (req, res) => {
  try {
    const roles = await query('SELECT * FROM roles ORDER BY id ASC');
    res.json(roles);
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
