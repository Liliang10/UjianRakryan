const dotenv = require('dotenv');

dotenv.config();

const configuredPort = Number.parseInt(process.env.PORT, 10);
const port =
  Number.isInteger(configuredPort) && configuredPort > 0 && configuredPort <= 65535
    ? configuredPort
    : 5002;

module.exports = {
  port,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((item) => item.trim())
    : [
        'http://localhost:3000',
        'http://localhost:5173',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:5173'
      ],

  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: parseInt(process.env.DB_PORT, 10) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'arenafit_db',
    connectionLimit: parseInt(process.env.DB_CONNECTION_LIMIT, 10) || 10,
    waitForConnections: true,
    queueLimit: 0,
    timezone: '+07:00'
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'arenafit_super_secret_jwt_key_2026_sports_app',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d'
  }
};
