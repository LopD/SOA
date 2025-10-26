// Initialize tracing FIRST before any other imports
import './tracing';

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { createProxyMiddleware } from 'http-proxy-middleware';
import dotenv from 'dotenv';
import { trace, context, SpanStatusCode, SpanKind } from '@opentelemetry/api';
import grpcAuthRoutes from './routes/grpc-auth';
import grpcTourRoutes from './routes/grpc-tour';
import sagaRoutes from './routes/saga-routes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

// Security middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// CORS
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:4000'],
  credentials: true
}));

// Logging
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Parse JSON only for specific routes that need it (gRPC routes, not proxy routes)
app.use('/api/auth', express.json({ limit: '10mb' }));
app.use('/api/saga', express.json({ limit: '10mb' }));
// JSON parsing for tours will be handled inside grpc-tour.ts routes individually
// NOT here, because keypoints/reviews proxy routes need raw body handling

// Custom tracing middleware
app.use((req: any, res: any, next: any) => {
  const tracer = trace.getTracer('api-gateway');
  const span = tracer.startSpan(`${req.method} ${req.path}`, {
    kind: SpanKind.SERVER,
    attributes: {
      'http.method': req.method,
      'http.url': req.url,
      'http.route': req.route?.path || req.path,
      'user.agent': req.get('User-Agent') || '',
    }
  });

  // Add custom attributes for SAGA and gRPC calls
  if (req.path.includes('/saga/')) {
    span.setAttributes({
      'service.operation': 'SAGA',
      'saga.type': req.path.split('/').pop() || 'unknown'
    });
  }

  if (req.path.includes('/api/auth/') || req.path.includes('/api/tours/')) {
    span.setAttributes({
      'service.operation': 'gRPC',
      'grpc.service': req.path.includes('/auth/') ? 'auth-service' : 'tour-service'
    });
  }

  context.with(trace.setSpan(context.active(), span), () => {
    span.addEvent('request.start');
    
    res.on('finish', () => {
      span.setAttributes({
        'http.status_code': res.statusCode,
        'http.response.size': res.get('Content-Length') || 0
      });
      
      if (res.statusCode >= 400) {
        span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${res.statusCode}` });
      }
      
      span.addEvent('request.finish');
      span.end();
    });
    
    next();
  });
});

// Service URLs
const SERVICES = {
  AUTH: process.env.AUTH_SERVICE_URL || 'http://localhost:3000',
  PROFILE: process.env.PROFILE_SERVICE_URL || 'http://localhost:3001', 
  BLOG: process.env.BLOG_SERVICE_URL || 'http://localhost:3003',
  FOLLOWER: process.env.FOLLOWER_SERVICE_URL || 'http://localhost:3004',
  TOUR: process.env.TOUR_SERVICE_URL || 'http://localhost:3005'
};

// Health check for gateway itself
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'api-gateway',
    timestamp: new Date().toISOString(),
    services: Object.keys(SERVICES)
  });
});

// Service health checks
app.get('/health/:service', createProxyMiddleware({
  router: (req) => {
    const service = req.params.service?.toLowerCase();
    switch(service) {
      case 'auth': return SERVICES.AUTH;
      case 'profile': return SERVICES.PROFILE;
      case 'blog': return SERVICES.BLOG;
      case 'follower': return SERVICES.FOLLOWER;
      case 'tour': return SERVICES.TOUR;
      default: return undefined;
    }
  },
  pathRewrite: { '^/health/[^/]+': '/health' },
  changeOrigin: true,
  timeout: 5000
}));

// gRPC Auth Routes (new RPC implementation)
app.use('/api/auth', grpcAuthRoutes);

// Remove legacy HTTP Auth proxy - now using gRPC only

// Profile Service Routes  
app.use('/api/profile', createProxyMiddleware({
  target: SERVICES.PROFILE,
  changeOrigin: true,
  pathRewrite: { '^/api/profile': '' },
  timeout: 20000,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`Profile proxy: ${req.method} ${req.url} -> ${proxyReq.path}`);
  },
  onProxyRes: (proxyRes, req, res) => {
    console.log(`Profile response: ${proxyRes.statusCode}`);
  },
  onError: (err, req, res) => {
    console.error('Profile service proxy error:', err);
    res.status(503).json({ error: 'Profile service unavailable' });
  }
}));

// Blog Service Routes
app.use('/api/blog', createProxyMiddleware({
  target: SERVICES.BLOG,
  changeOrigin: true,
  pathRewrite: (path: string) => {
    console.log(` Blog pathRewrite: ${path}`);
    // /api/blog/blogs -> /api/blogs (svi blogovi)
    if (path === '/api/blog/blogs' || path === '/api/blog/blogs/') {
      return '/api/blogs/';
    }
    // /api/blog/{uuid}/add_comment/ -> /api/blogs/{uuid}/add_comment/
    const addCommentMatch = path.match(/^\/api\/blog\/([a-f0-9-]{36})\/add_comment\/$/);
    if (addCommentMatch) {
      const blogId = addCommentMatch[1];
      return `/api/blogs/${blogId}/add_comment/`;
    }
    // /api/blog/{uuid}/toggle_like/ -> /api/blogs/{uuid}/toggle_like/
    const toggleLikeMatch = path.match(/^\/api\/blog\/([a-f0-9-]{36})\/toggle_like\/$/);
    if (toggleLikeMatch) {
      const blogId = toggleLikeMatch[1];
      return `/api/blogs/${blogId}/toggle_like/`;
    }
    // /api/blog/{uuid} -> /api/blogs/{uuid}/ (specifican blog)
    const blogIdMatch = path.match(/^\/api\/blog\/([a-f0-9-]{36})\/?$/);
    if (blogIdMatch) {
      const blogId = blogIdMatch[1];
      return `/api/blogs/${blogId}/`;
    }
    // Fallback - sve ostalo kao /api/blogs/...
    return path.replace('/api/blog', '/api/blogs');
  },
  timeout: 20000,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`Blog proxy: ${req.method} ${req.url} -> ${proxyReq.path}`);
  },
  onError: (err, req, res) => {
    console.error('Blog service proxy error:', err);
    res.status(503).json({ error: 'Blog service unavailable' });
  }
}));

// Follower Service Routes
app.use('/api/follow', createProxyMiddleware({
  target: SERVICES.FOLLOWER,
  changeOrigin: true,
  pathRewrite: { '^/api/follow': '/api' },
  timeout: 30000,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`Proxying ${req.method} ${req.url} to ${SERVICES.FOLLOWER}${proxyReq.path}`);
    console.log('Request headers:', proxyReq.getHeaders());
    console.log('Request body:', req.body);
  },
  onProxyRes: (proxyRes, req, res) => {
    console.log(`Response from follower service: ${proxyRes.statusCode}`);
  },
  onError: (err, req, res) => {
    console.error('Follower service proxy error:', err);
    res.status(503).json({ error: 'Follower service unavailable' });
  }
}));

// Debug middleware to see all requests
app.use('/api/tours', (req, res, next) => {
  console.log(` DEBUG: Tour request: ${req.method} ${req.url} - Path: ${req.path}`);
  next();
});

// Keypoints and reviews are now handled inside grpc-tour.ts

// SAGA Routes for distributed transactions
app.use('/api/saga', sagaRoutes);

// gRPC Tour Routes (main implementation)
app.use('/api/tours', grpcTourRoutes);

// Tour Service Routes - HTTP Proxy (disabled - using gRPC instead)
// app.use('/api/tours', createProxyMiddleware({
//   target: SERVICES.TOUR,
//   changeOrigin: true,
//   pathRewrite: (path: string) => {
//     console.log(`🗺️ Tour proxy: ${path}`);
//     return path.replace('/api/tours', '/api/tours');
//   },
//   timeout: 10000,
//   onProxyReq: (proxyReq, req, res) => {
//     console.log(`Tour proxy: ${req.method} ${req.url} -> TOUR_SERVICE${proxyReq.path}`);
//   },
//   onError: (err, req, res) => {
//     console.error('Tour service proxy error:', err);
//     res.status(503).json({ error: 'Tour service unavailable' });
//   }
// }));

// Tour Service Static Files (uploads)
app.use('/api/tours/uploads', createProxyMiddleware({
  target: SERVICES.TOUR,
  changeOrigin: true,
  pathRewrite: { '^/api/tours/uploads': '/uploads' },
  timeout: 20000,
  onError: (err, req, res) => {
    console.error('Tour uploads proxy error:', err);
    res.status(503).json({ error: 'Tour uploads unavailable' });
  }
}));

// Position/Simulator Routes (part of tour service)
app.use('/api/position', createProxyMiddleware({
  target: SERVICES.TOUR,
  changeOrigin: true,
  pathRewrite: { '^/api/position': '/api/position' },
  timeout: 10000,
  onError: (err, req, res) => {
    console.error('Position service proxy error:', err);
    res.status(503).json({ error: 'Position service unavailable' });
  }
}));

// Cart Routes (part of tour service)
app.use('/api/cart', createProxyMiddleware({
  target: SERVICES.TOUR,
  changeOrigin: true,
  pathRewrite: { '^/api/cart': '/api/cart' },
  timeout: 10000,
  onError: (err, req, res) => {
    console.error('Cart service proxy error:', err);
    res.status(503).json({ error: 'Cart service unavailable' });
  }
}));

// Tour Execution Routes (part of tour service)
app.use('/api/execution', createProxyMiddleware({
  target: SERVICES.TOUR,
  changeOrigin: true,
  pathRewrite: { '^/api/execution': '/api/execution' },
  timeout: 20000,
  onError: (err, req, res) => {
    console.error('Execution service proxy error:', err);
    res.status(503).json({ error: 'Execution service unavailable' });
  }
}));

// Catch all undefined routes - MUST be after all route definitions
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Route not found',
    availableRoutes: [
      '/api/auth/*',
      '/api/profile/*', 
      '/api/blog/*',
      '/api/follow/*',
      '/api/tours/*',
      '/api/saga/*',
      '/api/position/*',
      '/api/cart/*',
      '/api/execution/*',
      '/health',
      '/health/:service'
    ]
  });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Gateway error:', err);
  res.status(500).json({
    error: 'Internal gateway error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(` API Gateway running on port ${PORT}`);
  console.log(' Proxying to services:');
  Object.entries(SERVICES).forEach(([name, url]) => {
    console.log(`   ${name}: ${url}`);
  });
  console.log('Available routes:');
  console.log('   /api/auth/* -> Auth Service (gRPC)');
  console.log('   /api/profile/* -> Profile Service');
  console.log('   /api/blog/* -> Blog Service');
  console.log('   /api/follow/* -> Follower Service');
  console.log('   /api/tours/* -> Tour Service (gRPC)');
  console.log('   /api/saga/* -> SAGA Transaction Service');
  console.log('   /api/position/* -> Position/Simulator');
  console.log('   /api/cart/* -> Cart/Purchase Service');
  console.log('   /api/execution/* -> Tour Execution Service');
});