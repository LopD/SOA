import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../database';
import { UserRole, JwtPayload } from '../types';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export class AuthController {
  static async login(username: string, password: string) {
    try {
      if (!username || !password) {
        return {
          success: false,
          message: 'Username and password required'
        };
      }

      const result = await pool.query(
        'SELECT * FROM users WHERE username = $1 OR email = $1',
        [username]
      );

      if (result.rows.length === 0) {
        return {
          success: false,
          message: 'Invalid login data'
        };
      }

      const user = result.rows[0];
      
      if (user.status === 'blocked') {
        return {
          success: false,
          message: 'Account is blocked'
        };
      }

      const isValidPassword = await bcrypt.compare(password, user.password);

      if (!isValidPassword) {
        return {
          success: false,
          message: 'Invalid login data'
        };
      }

      const token = jwt.sign({ userId: user.id, role: user.role } as JwtPayload, JWT_SECRET, { expiresIn: '999h' });

      return {
        success: true,
        message: 'Login success',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          status: user.status
        },
        token
      };
    } catch (error) {
      console.error('Login error:', error);
      return {
        success: false,
        message: 'Server error'
      };
    }
  }

  static async register(username: string, email: string, password: string, role: string) {
    try {
      if (!username || !email || !password || !role) {
        return {
          success: false,
          message: 'All data is needed'
        };
      }

      const validRoles: UserRole[] = ['guide', 'tourist', 'administrator'];
      if (!validRoles.includes(role as UserRole)) {
        return {
          success: false,
          message: 'Nevalidna uloga'
        };
      }

      const userExists = await pool.query(
        'SELECT * FROM users WHERE username = $1 OR email = $2',
        [username, email]
      );

      if (userExists.rows.length > 0) {
        return {
          success: false,
          message: 'User with name/email already exists'
        };
      }

      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      const result = await pool.query(
        'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, username, email, role, status, created_at',
        [username, email, hashedPassword, role]
      );

      const user = result.rows[0];

      return {
        success: true,
        message: 'User is successfully created',
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          status: user.status,
          createdAt: user.created_at
        }
      };
    } catch (error) {
      console.error('Registration error:', error);
      return {
        success: false,
        message: 'Server error'
      };
    }
  }

  static async verifyToken(token: string) {
    try {
      if (!token) {
        return {
          valid: false,
          error: 'Token nije pronađen'
        };
      }

      const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
      const result = await pool.query(
        'SELECT id, username, email, role, status FROM users WHERE id = $1',
        [decoded.userId]
      );

      if (result.rows.length === 0) {
        return {
          valid: false,
          error: 'User not found'
        };
      }

      const user = result.rows[0];
      
      if (user.status === 'blocked') {
        return {
          valid: false,
          error: 'Account blocked'
        };
      }

      return {
        valid: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          status: user.status
        }
      };
    } catch (error) {
      console.error('Token verification error:', error);
      return {
        valid: false,
        error: 'Bad token'
      };
    }
  }

  static async refreshToken(refreshToken: string) {
    try {
      // Simple implementation - in production you'd store refresh tokens in DB
      const decoded = jwt.verify(refreshToken, JWT_SECRET) as JwtPayload;
      const newToken = jwt.sign({ userId: decoded.userId, role: decoded.role }, JWT_SECRET, { expiresIn: '999h' });
      
      return {
        success: true,
        token: newToken,
        refreshToken: refreshToken // In production, generate new refresh token
      };
    } catch (error) {
      return {
        success: false,
        error: 'Invalid refresh token'
      };
    }
  }
}