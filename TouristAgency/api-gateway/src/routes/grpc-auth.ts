import { Router, Request, Response } from 'express';
import { authGrpcClient } from '../grpc-clients/auth-client';
import http from 'http';
import https from 'https';
import { URL } from 'url';

const router = Router();

// Helper function to make HTTP requests
function makeHttpRequest(url: string, options: any = {}): Promise<any> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const client = urlObj.protocol === 'https:' ? https : http;
    
    const requestOptions = {
      hostname: urlObj.hostname,
      port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
      path: urlObj.pathname + urlObj.search,
      method: options.method || 'GET',
      headers: options.headers || {}
    };

    const req = client.request(requestOptions, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(data);
          resolve({ data: jsonData, status: res.statusCode });
        } catch (error) {
          resolve({ data: data, status: res.statusCode });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    if (options.data) {
      req.write(JSON.stringify(options.data));
    }

    req.end();
  });
}

// Standard auth endpoints using gRPC
router.post('/login', async (req: Request, res: Response) => {
  try {
    console.log('DEBUG: Login request body:', JSON.stringify(req.body));
    const { email, username, password } = req.body;
    const loginIdentifier = email || username;
    console.log('DEBUG: Extracted email:', email, 'username:', username, 'password:', password ? '[REDACTED]' : 'undefined');
    
    if (!loginIdentifier || !password) {
      console.log('DEBUG: Missing credentials - email:', !!email, 'username:', !!username, 'password:', !!password);
      return res.status(400).json({ error: 'Email or username and password are required' });
    }

    console.log('API Gateway: Processing login via gRPC');
    const response = await authGrpcClient.login(loginIdentifier, password);
    
    if (response.success) {
      res.json({
        message: response.message,
        user: response.user,
        token: response.token
      });
    } else {
      res.status(401).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password, role } = req.body;
    
    if (!username || !email || !password || !role) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    console.log('API Gateway: Processing register via gRPC');
    const response = await authGrpcClient.register(username, email, password, role);
    
    if (response.success) {
      res.status(201).json({
        message: response.message,
        user: response.user
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway register error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/verify', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    console.log('API Gateway: Processing token verification via gRPC');
    const response = await authGrpcClient.verifyToken(token);
    
    if (response.valid) {
      res.json({
        user: response.user
      });
    } else {
      res.status(401).json({
        error: response.error
      });
    }
  } catch (error) {
    console.error('API Gateway verify error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token is required' });
    }

    console.log('API Gateway: Processing token refresh via gRPC');
    const response = await authGrpcClient.refreshToken(refreshToken);
    
    if (response.success) {
      res.json({
        token: response.token,
        refreshToken: response.refresh_token
      });
    } else {
      res.status(401).json({
        error: response.error
      });
    }
  } catch (error) {
    console.error('API Gateway refresh error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Login endpoint
router.post('/grpc/login', async (req: Request, res: Response) => {
  try {
    const { email, username, password } = req.body;
    const loginIdentifier = email || username;
    
    if (!loginIdentifier || !password) {
      return res.status(400).json({ error: 'Email or username and password are required' });
    }

    console.log('API Gateway: Processing gRPC login request');
    const response = await authGrpcClient.login(loginIdentifier, password);
    
    if (response.success) {
      res.json({
        message: response.message,
        user: response.user,
        token: response.token
      });
    } else {
      res.status(401).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Register endpoint
router.post('/grpc/register', async (req: Request, res: Response) => {
  try {
    const { username, email, password, role } = req.body;
    
    if (!username || !email || !password || !role) {
      return res.status(400).json({ error: 'All fields are required' });
    }

    console.log('API Gateway: Processing gRPC register request');
    const response = await authGrpcClient.register(username, email, password, role);
    
    if (response.success) {
      res.status(201).json({
        message: response.message,
        user: response.user
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC register error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Token verification endpoint
router.get('/grpc/verify', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    console.log('API Gateway: Processing gRPC token verification');
    const response = await authGrpcClient.verifyToken(token);
    
    if (response.valid) {
      res.json({
        user: response.user
      });
    } else {
      res.status(401).json({
        error: response.error
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC verify error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Token refresh endpoint
router.post('/grpc/refresh', async (req: Request, res: Response) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(400).json({ error: 'Refresh token is required' });
    }

    console.log('API Gateway: Processing gRPC token refresh');
    const response = await authGrpcClient.refreshToken(refreshToken);
    
    if (response.success) {
      res.json({
        token: response.token,
        refreshToken: response.refresh_token
      });
    } else {
      res.status(401).json({
        error: response.error
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC refresh error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin endpoints - proxy to auth service HTTP endpoints since gRPC doesn't have admin methods yet
router.get('/admin/users', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    console.log('API Gateway: Processing get all users via HTTP proxy (admin)');
    // Since gRPC doesn't have admin methods, proxy directly to auth service HTTP endpoint
    const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:3000';
    
    const response = await makeHttpRequest(`${authServiceUrl}/admin/users`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway admin users error:', error);
    if (error.status) {
      res.status(error.status).json(error.data || { error: 'Auth service error' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.get('/users', async (req: Request, res: Response) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    console.log('API Gateway: Processing get all users via HTTP proxy');
    const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:3000';
    
    const response = await makeHttpRequest(`${authServiceUrl}/users`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway users error:', error);
    if (error.status) {
      res.status(error.status).json(error.data || { error: 'Auth service error' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// Admin block user endpoint
router.post('/admin/users/:userId/block', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    console.log('API Gateway: Processing block user via HTTP proxy (admin)');
    // Since gRPC doesn't have admin methods, proxy directly to auth service HTTP endpoint
    const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:3000';
    
    const response = await makeHttpRequest(`${authServiceUrl}/admin/users/${userId}/block`, {
      method: 'POST',
      headers: { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: {}
    });
    
    if (response.status >= 400) {
      return res.status(response.status).json(response.data);
    }
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway admin block user error:', error);
    if (error.status) {
      res.status(error.status).json(error.data || { error: 'Auth service error' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// Admin unblock user endpoint
router.post('/admin/users/:userId/unblock', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    console.log('API Gateway: Processing unblock user via HTTP proxy (admin)');
    // Since gRPC doesn't have admin methods, proxy directly to auth service HTTP endpoint
    const authServiceUrl = process.env.AUTH_SERVICE_URL || 'http://localhost:3000';
    
    const response = await makeHttpRequest(`${authServiceUrl}/admin/users/${userId}/unblock`, {
      method: 'POST',
      headers: { 
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      data: {}
    });
    
    if (response.status >= 400) {
      return res.status(response.status).json(response.data);
    }
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway admin unblock user error:', error);
    if (error.status) {
      res.status(error.status).json(error.data || { error: 'Auth service error' });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

export default router;