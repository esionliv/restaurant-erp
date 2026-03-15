module.exports = {
  port: 3000,
  jwtSecret: 'restaurant-erp-secret-key-2024',
  jwtExpiresIn: '24h',
  database: {
    host: 'localhost',
    port: 3306,
    user: 'root',
    password: 'root',
    database: 'restaurant_erp',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  }
};
