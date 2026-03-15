const jwt = require('jsonwebtoken');
const config = require('../config');

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ message: '未提供认证令牌' });
    }

    const decoded = jwt.verify(token, config.jwtSecret);
    req.user = decoded;
    next();
  } catch (error) {
    return res.status(401).json({ message: '认证失败' });
  }
};

const checkPermission = (permissions) => {
  return (req, res, next) => {
    const userPermissions = req.user.permissions || [];

    if (userPermissions.includes('all')) {
      return next();
    }

    const hasPermission = permissions.every(p => userPermissions.includes(p));

    if (!hasPermission) {
      return res.status(403).json({ message: '没有权限执行此操作' });
    }

    next();
  };
};

module.exports = { authMiddleware, checkPermission };
