import axios from 'axios';
import { Request, Response } from 'express';
import { AuthUser } from './types';

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3000';

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: any): Promise<void> => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      res.status(401).json({ error: 'Token not found' });
      return;
    }

    // Verify token with auth service
    const response = await axios.get(`${AUTH_SERVICE_URL}/verify`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    req.user = {
      userId: response.data.user.id,
      role: response.data.user.role
    };

    next();
  } catch (error: any) {
    console.error('Token verification error:', error.response?.status || error.message || 'Unknown error');
    res.status(401).json({ error: 'Bad token' });
  }
};