const express = require('express');
const { query, run } = require('../config/database');

const router = express.Router();

// 获取交易记录
router.get('/', async (req, res) => {
  try {
    const { type, payment_method, start_date, end_date } = req.query;
    let sql = `SELECT t.*, o.order_no, u.name as operator_name
               FROM transactions t
               LEFT JOIN orders o ON t.order_id = o.id
               LEFT JOIN users u ON t.operator_id = u.id
               WHERE 1=1`;
    let params = [];

    if (type) {
      sql += ' AND t.type = ?';
      params.push(type);
    }
    if (payment_method) {
      sql += ' AND t.payment_method = ?';
      params.push(payment_method);
    }
    if (start_date) {
      sql += ' AND DATE(t.created_at) >= ?';
      params.push(start_date);
    }
    if (end_date) {
      sql += ' AND DATE(t.created_at) <= ?';
      params.push(end_date);
    }

    sql += ' ORDER BY t.created_at DESC LIMIT 200';
    const transactions = await query(sql, params);
    res.json(transactions);
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 添加支出记录
router.post('/expense', async (req, res) => {
  try {
    const { amount, category, remark, operator_id } = req.body;

    if (!amount || amount <= 0) {
      return res.status(400).json({ message: '请填写正确的金额' });
    }

    const result = await run(
      'INSERT INTO transactions (type, amount, category, operator_id, remark) VALUES (?, ?, ?, ?, ?)',
      ['expense', amount, category || '其他', operator_id || req.user.id, remark || '']
    );

    res.json({ id: result.lastID, message: '添加成功' });
  } catch (error) {
    console.error('Add expense error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取收支统计
router.get('/stats', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let dateCondition = '';
    let params = [];

    if (start_date && end_date) {
      dateCondition = 'AND DATE(created_at) BETWEEN ? AND ?';
      params = [start_date, end_date];
    } else {
      // 默认本月
      dateCondition = 'AND YEAR(created_at) = YEAR(DATE("now")) AND MONTH(created_at) = MONTH(DATE("now"))';
    }

    const stats = await query(`
      SELECT
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense,
        COUNT(CASE WHEN type = 'income' THEN 1 END) as income_count,
        COUNT(CASE WHEN type = 'expense' THEN 1 END) as expense_count
      FROM transactions
      WHERE 1=1 ${dateCondition}
    `, params);

    const result = stats[0] || {};
    result.profit = (result.total_income || 0) - (result.total_expense || 0);

    res.json(result);
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 按日统计
router.get('/stats/daily', async (req, res) => {
  try {
    const { days = 30 } = req.query;

    const daily = await query(`
      SELECT
        DATE(created_at) as date,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense
      FROM transactions
      WHERE created_at >= DATE(DATE("now"), "-${parseInt(days)} days")
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    res.json(daily);
  } catch (error) {
    console.error('Get daily stats error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 按分类统计
router.get('/stats/category', async (req, res) => {
  try {
    const { type, start_date, end_date } = req.query;

    let sql = `
      SELECT category, SUM(amount) as total, COUNT(*) as count
      FROM transactions
      WHERE type = ?
    `;
    let params = [type];

    if (start_date && end_date) {
      sql += ' AND DATE(created_at) BETWEEN ? AND ?';
      params.push(start_date, end_date);
    }

    sql += ' GROUP BY category ORDER BY total DESC';
    const categoryStats = await query(sql, params);

    res.json(categoryStats);
  } catch (error) {
    console.error('Get category stats error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
