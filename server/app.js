const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const config = require('./config');
const { initDatabase } = require('./config/database');
const { authMiddleware } = require('./middleware/auth');

// 路由
const authRoutes = require('./routes/auth');
const dishesRoutes = require('./routes/dishes');
const tablesRoutes = require('./routes/tables');
const ordersRoutes = require('./routes/orders');
const inventoryRoutes = require('./routes/inventory');
const purchaseRoutes = require('./routes/purchase');
const financeRoutes = require('./routes/finance');
const usersRoutes = require('./routes/users');
const membersRoutes = require('./routes/members');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const server = http.createServer(app);

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// 中间件
app.use(cors());
app.use(express.json());

// 静态文件
app.use('/uploads', express.static('uploads'));

// 公开路由
app.use('/api/auth', authRoutes);

// 认证中间件
app.use('/api', authMiddleware);

// API路由
app.use('/api/dishes', dishesRoutes);
app.use('/api/tables', tablesRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/purchase', purchaseRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/members', membersRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Socket.IO 事件
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  // 加入房间
  socket.on('join', (room) => {
    socket.join(room);
    console.log(`Socket ${socket.id} joined room: ${room}`);
  });

  // 离开房间
  socket.on('leave', (room) => {
    socket.leave(room);
    console.log(`Socket ${socket.id} left room: ${room}`);
  });

  // 订单更新广播
  socket.on('order-update', (data) => {
    io.to('kitchen').emit('order-updated', data);
    io.to('orders').emit('order-updated', data);
  });

  // 叫号
  socket.on('call-number', (data) => {
    io.to('kitchen').emit('number-called', data);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// 将io挂载到req
app.use((req, res, next) => {
  req.io = io;
  next();
});

// 错误处理
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ message: '服务器错误' });
});

// 初始化数据库并启动服务器
initDatabase();
server.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`);
});

module.exports = { app, io };
