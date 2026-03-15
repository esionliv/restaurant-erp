const express = require('express');
const { query, run } = require('../config/database');

const router = express.Router();

// 获取会员列表
router.get('/', async (req, res) => {
  try {
    const { level, status, keyword } = req.query;
    let sql = 'SELECT * FROM members WHERE 1=1';
    let params = [];

    if (level) {
      sql += ' AND level = ?';
      params.push(level);
    }
    if (status !== undefined) {
      sql += ' AND status = ?';
      params.push(status);
    }
    if (keyword) {
      sql += ' AND (name LIKE ? OR phone LIKE ?)';
      params.push(`%${keyword}%`, `%${keyword}%`);
    }

    sql += ' ORDER BY id DESC';
    const members = await query(sql, params);
    res.json(members);
  } catch (error) {
    console.error('Get members error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取单个会员
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const members = await query('SELECT * FROM members WHERE id = ?', [id]);

    if (members.length === 0) {
      return res.status(404).json({ message: '会员不存在' });
    }

    const member = members[0];
    const logs = await query(`
      SELECT ml.*, o.order_no
      FROM member_logs ml
      LEFT JOIN orders o ON ml.order_id = o.id
      WHERE ml.member_id = ?
      ORDER BY ml.created_at DESC
      LIMIT 20
    `, [id]);

    res.json({ ...member, logs });
  } catch (error) {
    console.error('Get member error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加会员
router.post('/', async (req, res) => {
  try {
    const { name, phone, gender, birthday } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ message: '请填写姓名和手机号' });
    }

    // 检查手机号是否已存在
    const existing = await query('SELECT id FROM members WHERE phone = ?', [phone]);
    if (existing.length > 0) {
      return res.status(400).json({ message: '手机号已被注册' });
    }

    const result = await run(
      'INSERT INTO members (name, phone, gender, birthday) VALUES (?, ?, ?, ?)',
      [name, phone, gender || null, birthday || null]
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 修改会员
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, gender, birthday, level, status } = req.body;

    const updates = [];
    const params = [];

    if (name) {
      updates.push('name = ?');
      params.push(name);
    }
    if (phone) {
      // 检查手机号是否被其他会员使用
      const existing = await query('SELECT id FROM members WHERE phone = ? AND id != ?', [phone, id]);
      if (existing.length > 0) {
        return res.status(400).json({ message: '手机号已被其他会员使用' });
      }
      updates.push('phone = ?');
      params.push(phone);
    }
    if (gender !== undefined) {
      updates.push('gender = ?');
      params.push(gender);
    }
    if (birthday !== undefined) {
      updates.push('birthday = ?');
      params.push(birthday);
    }
    if (level !== undefined) {
      updates.push('level = ?');
      params.push(level);
    }
    if (status !== undefined) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ message: '没有要更新的内容' });
    }

    params.push(id);
    await run(`UPDATE members SET ${updates.join(', ')} WHERE id = ?`, params);

    res.json({ message: '修改成功' });
  } catch (error) {
    console.error('Update member error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 删除会员
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await run('DELETE FROM members WHERE id = ?', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete member error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 充值
router.post('/:id/recharge', async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, remark } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: '请填写正确的充值金额' });
    }

    // 更新余额和积分
    const points = Math.floor(amount); // 1元=1积分
    await run(
      'UPDATE members SET balance = balance + ?, points = points + ? WHERE id = ?',
      [amount, points, id]
    );

    // 记录日志
    await run(
      'INSERT INTO member_logs (member_id, type, amount, points, remark) VALUES (?, ?, ?, ?, ?)',
      [id, 'recharge', amount, points, remark || '充值']
    );

    res.json({ message: '充值成功' });
  } catch (error) {
    console.error('Recharge error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 积分抵扣/调整
router.post('/:id/adjust-points', async (req, res) => {
  try {
    const { id } = req.params;
    const { points, remark } = req.body;

    if (!points || points === 0) {
      return res.status(400).json({ message: '请填写积分' });
    }

    // 检查积分是否足够（如果是扣减）
    if (points < 0) {
      const member = await query('SELECT points FROM members WHERE id = ?', [id]);
      if (member[0].points < Math.abs(points)) {
        return res.status(400).json({ message: '积分不足' });
      }
    }

    // 更新积分
    await run(
      'UPDATE members SET points = points + ? WHERE id = ?',
      [points, id]
    );

    // 记录日志
    await run(
      'INSERT INTO member_logs (member_id, type, points, remark) VALUES (?, ?, ?, ?)',
      [id, 'adjust', points, remark || '积分调整']
    );

    res.json({ message: '调整成功' });
  } catch (error) {
    console.error('Adjust points error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取会员统计
router.get('/stats', async (req, res) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*) as total_members,
        SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) as active_members,
        SUM(balance) as total_balance,
        SUM(points) as total_points
      FROM members
    `);
    res.json(stats[0]);
  } catch (error) {
    console.error('Get member stats error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
