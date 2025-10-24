import { Pool } from 'pg';

const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'soa_auth',
  password: process.env.DB_PASSWORD || 'ftn',
  port: parseInt(process.env.DB_PORT || '5432', 10),
});

export const initDatabase = async (): Promise<void> => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(255) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        role VARCHAR(50) CHECK (role IN ('guide', 'tourist', 'administrator')) NOT NULL,
        status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'blocked')) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        blocked_at TIMESTAMP,
        blocked_by INTEGER REFERENCES users(id)
      )
    `);
    console.log('Database initialized successfully');
  } catch (err) {
    console.error('Error initializing database:', err);
  }
};

export { pool };