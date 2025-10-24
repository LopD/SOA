import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import { pool, initDatabase } from './database';
import { UserRegistration, UserLogin, AuthResponse, JwtPayload, UserRole, UserResponse, UserStatus } from './types';
import { startGrpcServer } from './grpc-server';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

app.use(cors());
app.use(express.json());

interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}

const authenticateToken = (req: AuthenticatedRequest, res: Response, next: any): void => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    res.status(401).json({ error: 'Token nije pronađen' });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Nevaljan token' });
  }
};

const requireAdmin = (req: AuthenticatedRequest, res: Response, next: any): void => {
  if (req.user?.role !== 'administrator') {
    res.status(403).json({ error: 'Admin permission required' });
    return;
  }
  next();
};

app.post('/register', async (req: Request, res: Response): Promise<void> => {
  try {
    let req_body = req.body;
    // console.log("whatever!!!!")
    // let a = 999;
    // const 123 = ServerReadableStreamImpl;
    const { username, email, password, role }: UserRegistration = req.body;

    if (!username || !email || !password || !role) {
      res.status(400).json({ error: 'All data must be filled' });
      return;
    }

    const validRoles: UserRole[] = ['guide', 'tourist', 'administrator'];
    if (!validRoles.includes(role)) {
      res.status(400).json({ error: 'user role not found' });
      return;
    }
    // if (role === 'administrator') {
    //   res.status(400).json({ error: 'can not register as administrator' });
    //   return;
    // }

    const userExists = await pool.query(
      'SELECT * FROM users WHERE username = $1 OR email = $2',
      [username, email]
    );

    if (userExists.rows.length > 0) {
      res.status(400).json({ error: 'User with name/email already exists' });
      return;
    }

    // encrypt password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const result = await pool.query(
      'INSERT INTO users (username, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, username, email, role, status, created_at',
      [username, email, hashedPassword, role]
    );

    // sing in token for 7 days for developement
    const user = result.rows[0];
    const token = jwt.sign({ userId: user.id, role: user.role } as JwtPayload, JWT_SECRET, { expiresIn: '999h' }); 

    const response: AuthResponse = {
      message: 'Registration successful',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status,
        createdAt: user.created_at
      },
      token
    };

    res.status(201).json(response);
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Some server error' });
  }
});

app.post('/login', async (req: Request, res: Response): Promise<void> => {
  try {
    const { username, password }: UserLogin = req.body;

    if (!username || !password) {
      res.status(400).json({ error: 'Name and password is required' });
      return;
    }

    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1',
      [username]
    );

    if (result.rows.length === 0) {
      res.status(401).json({ error: 'user not found' });
      return;
    }

    const user = result.rows[0];
    
    if (user.status === 'blocked') {
      res.status(401).json({ error: 'Your account is blocked' });
      return;
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    if (!isValidPassword) {
      res.status(401).json({ error: 'Invalid password' });
      return;
    }

    const token = jwt.sign({ userId: user.id, role: user.role } as JwtPayload, JWT_SECRET, { expiresIn: '999h' });

    const response: AuthResponse = {
      message: 'Successful login',
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status
      },
      token
    };

    res.json(response);
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Some server error' });
  }
});

// Get all users (for following suggestions)
app.get('/users', authenticateToken, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(`
      SELECT 
        id, 
        username, 
        role
      FROM users 
      WHERE status = 'active'
      ORDER BY username ASC
    `);

    res.json({ users: result.rows });
  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({ error: 'Failed to load user' });
  }
});

// Get user by ID
app.get('/user/:userId', async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    
    const result = await pool.query(`
      SELECT 
        id, 
        username, 
        role,
        status
      FROM users 
      WHERE id = $1
    `, [userId]);

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const user = result.rows[0];
    res.json({
      id: user.id,
      username: user.username,
      role: user.role,
      status: user.status
    });
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Admin endpoints
app.get('/admin/users', authenticateToken, requireAdmin, async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query(`
      SELECT 
        u.id, 
        u.username, 
        u.email, 
        u.role, 
        u.status, 
        u.created_at,
        u.blocked_at,
        blocker.username as blocked_by_username
      FROM users u
      LEFT JOIN users blocker ON u.blocked_by = blocker.id
      ORDER BY u.created_at DESC
    `);

    const users = result.rows.map(user => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.created_at,
      blockedAt: user.blocked_at,
      blockedByUsername: user.blocked_by_username
    }));

    res.json({ users });
  } catch (error) {
    console.error('Admin users list error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/admin/users/:userId/block', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;
    const adminId = req.user!.userId;

    if (parseInt(userId) === adminId) {
      res.status(400).json({ error: 'Can not block your own profile' });
      return;
    }

    // check user status
    const userCheck = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    if (userCheck.rows[0].status === 'blocked') {
      res.status(400).json({ error: 'user already blocked' });
      return;
    }

    await pool.query(
      'UPDATE users SET status = $1, blocked_at = CURRENT_TIMESTAMP, blocked_by = $2 WHERE id = $3',
      ['blocked', adminId, userId]
    );

    res.json({ message: 'user successfully blocked' });
  } catch (error) {
    console.error('Block user error:', error);
    res.status(500).json({ error: 'some server error' });
  }
});


app.get('/verify', async (req: Request, res: Response): Promise<void> => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      res.status(401).json({ error: 'Token not found' });
      return;
    }

    const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
    const result = await pool.query(
      'SELECT id, username, email, role, status FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const user: UserResponse = result.rows[0];
    res.json({ user });
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(401).json({ error: 'Bad token' });
  }
});




app.post('/admin/users/:userId/unblock', authenticateToken, requireAdmin, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { userId } = req.params;

    const userCheck = await pool.query('SELECT * FROM users WHERE id = $1', [userId]);
    if (userCheck.rows.length === 0) {
      res.status(404).json({ error: 'user not found' });
      return;
    }

    if (userCheck.rows[0].status === 'active') {
      res.status(400).json({ error: 'user is blocked' });
      return;
    }

    await pool.query(
      'UPDATE users SET status = $1, blocked_at = NULL, blocked_by = NULL WHERE id = $2',
      ['active', userId]
    );

    res.json({ message: 'User successfully blocked' });
  } catch (error) {
    console.error('Unblock user error:', error);
    res.status(500).json({ error: 'Some server error' });
  }
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'OK', service: 'Auth Service' });
});

const startServer = async (): Promise<void> => {
  try {
    await initDatabase();
    
    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`Auth HTTP service running on port ${PORT}`);
    });
    
    // Start gRPC server
    const GRPC_PORT = process.env.GRPC_PORT ? parseInt(process.env.GRPC_PORT) : 50051;
    startGrpcServer(GRPC_PORT);
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();