const express = require('express');
const { query } = require('../config/database');

const router = express.Router();

// 获取今日概览
router.get('/overview', async (req, res) => {
  try {
    // 今日订单统计
    const todayOrders = await query(`
      SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as completed_orders,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_orders,
        SUM(CASE WHEN status = 'cooking' THEN 1 ELSE 0 END) as cooking_orders
      FROM orders
      WHERE DATE(created_at) = DATE('now')
    `);

    // 今日营收
    const todayIncome = await query(`
      SELECT
        COALESCE(SUM(amount), 0) as total,
        COUNT(*) as count
      FROM transactions
      WHERE type = 'income' AND DATE(created_at) = DATE('now')
    `);

    // 今日支出
    const todayExpense = await query(`
      SELECT
        COALESCE(SUM(amount), 0) as total,
        COUNT(*) as count
      FROM transactions
      WHERE type = 'expense' AND DATE(created_at) = DATE('now')
    `);

    // 桌台状态
    const tableStats = await query(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN status = 'free' THEN 1 ELSE 0 END) as free_tables,
        SUM(CASE WHEN status = 'occupied' THEN 1 ELSE 0 END) as occupied_tables,
        SUM(CASE WHEN status = 'reserved' THEN 1 ELSE 0 END) as reserved_tables
      FROM tables
    `);

    // 库存预警
    const lowStock = await query(`
      SELECT COUNT(*) as count
      FROM inventory
      WHERE status = 1 AND quantity <= min_stock
    `);

    // 会员统计
    const memberStats = await query(`
      SELECT
        COUNT(*) as total,
        SUM(balance) as total_balance
      FROM members
      WHERE status = 1
    `);

    res.json({
      orders: todayOrders[0],
      income: todayIncome[0],
      expense: todayExpense[0],
      tables: tableStats[0],
      low_stock: lowStock[0].count,
      members: memberStats[0]
    });
  } catch (error) {
    console.error('Get overview error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取销售趋势
router.get('/sales-trend', async (req, res) => {
  try {
    const { days = 7 } = req.query;

    const trend = await query(`
      SELECT
        DATE(created_at) as date,
        COUNT(*) as order_count,
        SUM(actual_total) as total_income
      FROM orders
      WHERE status = 'paid' AND created_at >= DATE(DATE('now'), '-${parseInt(days)} days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `);

    res.json(trend);
  } catch (error) {
    console.error('Get sales trend error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取菜品销量排行
router.get('/dish-rankings', async (req, res) => {
  try {
    const { limit = 10, start_date, end_date } = req.query;

    let dateCondition = '';
    let params = [];

    if (start_date && end_date) {
      dateCondition = 'AND DATE(o.created_at) BETWEEN ? AND ?';
      params = [start_date, end_date];
    } else {
      dateCondition = "AND DATE(o.created_at) = DATE('now')";
    }

    const rankings = await query(`
      SELECT
        oi.dish_id,
        oi.dish_name,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.subtotal) as total_amount,
        COUNT(DISTINCT oi.order_id) as order_count
      FROM order_items oi
      LEFT JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'paid' ${dateCondition}
      GROUP BY oi.dish_id, oi.dish_name
      ORDER BY total_quantity DESC
      LIMIT ?
    `, [...params, parseInt(limit)]);

    res.json(rankings);
  } catch (error) {
    console.error('Get dish rankings error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取时区销售数据（按小时）
router.get('/hourly-sales', async (req, res) => {
  try {
    const { date } = req.query;

    const targetDate = date || new Date().toISOString().split('T')[0];
    const sales = await query(`
      SELECT
        CAST(strftime('%H', created_at) AS INTEGER) as hour,
        COUNT(*) as order_count,
        SUM(actual_total) as total_income
      FROM orders
      WHERE status = 'paid' AND DATE(created_at) = ?
      GROUP BY CAST(strftime('%H', created_at) AS INTEGER)
      ORDER BY hour ASC
    `, [targetDate]);

    // 补齐没有数据的时段
    const hourlyData = [];
    for (let i = 0; i < 24; i++) {
      const existing = sales.find(s => s.hour === i);
      hourlyData.push({
        hour: i,
        order_count: existing ? existing.order_count : 0,
        total_income: existing ? existing.total_income : 0
      });
    }

    res.json(hourlyData);
  } catch (error) {
    console.error('Get hourly sales error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取分类销售占比
router.get('/category-sales', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    let dateCondition = '';
    let params = [];

    if (start_date && end_date) {
      dateCondition = 'AND DATE(o.created_at) BETWEEN ? AND ?';
      params = [start_date, end_date];
    } else {
      dateCondition = "AND DATE(o.created_at) = DATE('now')";
    }

    const categorySales = await query(`
      SELECT
        c.id,
        c.name,
        SUM(oi.subtotal) as total_amount,
        SUM(oi.quantity) as total_quantity
      FROM order_items oi
      LEFT JOIN orders o ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      LEFT JOIN categories c ON d.category_id = c.id
      WHERE o.status = 'paid' ${dateCondition}
      GROUP BY c.id, c.name
      ORDER BY total_amount DESC
    `, params);

    res.json(categorySales);
  } catch (error) {
    console.error('Get category sales error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

// 获取经营报表
router.get('/report', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      return res.status(400).json({ message: '请选择日期范围' });
    }

    // 订单统计
    const orderStats = await query(`
      SELECT
        COUNT(*) as total_orders,
        SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) as completed_orders,
        SUM(total) as gross_income,
        SUM(actual_total) as net_income,
        SUM(discount) as total_discount
      FROM orders
      WHERE DATE(created_at) BETWEEN ? AND ?
    `, [start_date, end_date]);

    // 交易统计
    const transactionStats = await query(`
      SELECT
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense,
        SUM(CASE WHEN payment_method = 'cash' THEN amount ELSE 0 END) as cash_income,
        SUM(CASE WHEN payment_method = 'wechat' THEN amount ELSE 0 END) as wechat_income,
        SUM(CASE WHEN payment_method = 'alipay' THEN amount ELSE 0 END) as alipay_income,
        SUM(CASE WHEN payment_method = 'member' THEN amount ELSE 0 END) as member_income
      FROM transactions
      WHERE DATE(created_at) BETWEEN ? AND ?
    `, [start_date, end_date]);

    // 菜品销量统计
    const dishStats = await query(`
      SELECT
        oi.dish_name,
        SUM(oi.quantity) as quantity,
        SUM(oi.subtotal) as amount
      FROM order_items oi
      LEFT JOIN orders o ON oi.order_id = o.id
      WHERE o.status = 'paid' AND DATE(o.created_at) BETWEEN ? AND ?
      GROUP BY oi.dish_name
      ORDER BY amount DESC
      LIMIT 10
    `, [start_date, end_date]);

    res.json({
      orders: orderStats[0],
      transactions: transactionStats[0],
      dishes: dishStats
    });
  } catch (error) {
    console.error('Get report error:', error);
    res.status(500).json({ message: '服务器错误' });
  }
});

module.exports = router;
