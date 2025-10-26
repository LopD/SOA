import { Router, Request, Response } from 'express';
import express from 'express';
import { tourGrpcClient } from '../grpc-clients/tour-client';
import { authGrpcClient } from '../grpc-clients/auth-client';
import { createProxyMiddleware } from 'http-proxy-middleware';
import axios from 'axios';

const router = Router();

// Debug middleware za keypoints
router.use('/:tourId/keypoints', (req, res, next) => {
  console.log(`DEBUG: Keypoints middleware hit! ${req.method} ${req.url} - params:`, req.params);
  next();
});

// HTTP Proxy for keypoints (not implemented in gRPC yet)
// MUST be BEFORE other routes to catch keypoints requests
router.use('/:tourId/keypoints', createProxyMiddleware({
  target: process.env.TOUR_SERVICE_URL || 'http://localhost:3005',
  changeOrigin: true,
  pathRewrite: (path, req) => {
    // Convert /68b5af0e623bcffa1d5683cd/keypoints to /api/tours/68b5af0e623bcffa1d5683cd/keypoints
    const tourId = (req as any).params.tourId;
    return `/api/tours/${tourId}/keypoints`;
  },
  timeout: 40000,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`Keypoints proxy: ${req.method} ${req.url} -> TOUR_SERVICE${proxyReq.path}`);
  },
  onError: (err, req, res) => {
    console.error('Keypoints proxy error:', err);
    res.status(503).json({ error: 'Keypoints service unavailable' });
  }
}));

// HTTP Proxy for reviews (not implemented in gRPC yet)
// MUST be BEFORE other routes to catch reviews requests
router.use('/:tourId/reviews', createProxyMiddleware({
  target: process.env.TOUR_SERVICE_URL || 'http://localhost:3005',
  changeOrigin: true,
  pathRewrite: (path, req) => {
    // Convert /68b5af0e623bcffa1d5683cd/reviews to /api/tours/68b5af0e623bcffa1d5683cd/reviews
    const tourId = (req as any).params.tourId;
    return `/api/tours/${tourId}/reviews`;
  },
  timeout: 20000,
  onProxyReq: (proxyReq, req, res) => {
    console.log(`📝 Reviews proxy: ${req.method} ${req.url} -> TOUR_SERVICE${proxyReq.path}`);
  },
  onError: (err, req, res) => {
    console.error('📝 Reviews proxy error:', err);
    res.status(503).json({ error: 'Reviews service unavailable' });
  }
}));

// Middleware to verify token via gRPC
const verifyTokenGrpc = async (req: any, res: Response, next: any) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ error: 'Token not provided' });
    }

    const authResponse = await authGrpcClient.verifyToken(token);
    
    if (authResponse.valid) {
      req.user = authResponse.user;
      next();
    } else {
      res.status(401).json({ error: authResponse.error });
    }
  } catch (error) {
    console.error('Token verification error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// JSON parsing middleware for gRPC routes only (not proxy routes)
const jsonParser = express.json({ limit: '10mb' });

// Standard tour endpoints using gRPC
router.post('/', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { name, description, difficulty, tags, price, transportTimes } = req.body;
    
    if (!name || !description || !difficulty) {
      return res.status(400).json({ error: 'Name, description, and difficulty are required' });
    }

    console.log("DEBUG: ",req.user, " ",req.user.role," ")
    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can create tours' });
    }

    console.log('API Gateway: Processing create tour via gRPC');
    const response = await tourGrpcClient.createTour({
      name,
      description,
      difficulty,
      tags: tags || [],
      price: price || 0,
      transport_times: transportTimes?.map((tt: any) => ({
        type: tt.type,
        minutes: tt.minutes
      })) || [],
      author_id: req.user.id,
      author_name: req.user.username
    });
    
    if (response.success) {
      res.status(201).json({
        message: response.message,
        tour: response.tour
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway create tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    let userId = undefined;
    
    // Try to get user ID from token if provided
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      try {
        const authResponse = await authGrpcClient.verifyToken(token);
        if (authResponse.valid) {
          userId = authResponse.user.id;
        }
      } catch (err) {
        // Token invalid, continue without user ID
      }
    }

    console.log('API Gateway: Processing get tour via gRPC');
    const response = await tourGrpcClient.getTour(id, userId);
    
    if (response.success) {
      // Transform tour to match frontend expectations
      const transformedTour = {
        ...response.tour,
        _id: response.tour.id,
        authorId: response.tour.author_id,
        authorName: response.tour.author_name,
        keyPoints: response.tour.key_points?.map((kp: any) => ({
          ...kp,
          _id: kp.id,
          images: kp.image ? [kp.image] : []
        })) || [],
        transportTimes: response.tour.transport_times || []
      };
      
      res.json(transformedTour);
    } else {
      res.status(404).json({
        error: response.error
      });
    }
  } catch (error) {
    console.error('API Gateway get tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, authorId, difficulty, limit, offset } = req.query;
    
    console.log('API Gateway: Processing get tours via gRPC');
    const response = await tourGrpcClient.getTours({
      status: status as string,
      author_id: authorId ? parseInt(authorId as string) : undefined,
      difficulty: difficulty as string,
      limit: limit ? parseInt(limit as string) : undefined,
      offset: offset ? parseInt(offset as string) : undefined
    });
    
    // Transform tours to match frontend expectations
    const transformedTours = response.tours?.map((tour: any) => ({
      ...tour,
      _id: tour.id,
      authorId: tour.author_id,
      authorName: tour.author_name,
      keyPoints: tour.key_points?.map((kp: any) => ({
        ...kp,
        _id: kp.id,
        images: kp.image ? [kp.image] : []
      })) || [],
      transportTimes: tour.transport_times || []
    })) || [];

    res.json({
      tours: transformedTours,
      count: transformedTours.length,
      totalCount: response.total_count
    });
  } catch (error) {
    console.error('API Gateway get tours error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/batch-status', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { updates } = req.body; // Array of {tourId, status}

    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can update tour statuses' });
    }

    if (!updates || !Array.isArray(updates)) {
      return res.status(400).json({ error: 'Updates array is required' });
    }

    console.log('API Gateway: Processing batch status update via gRPC');
    const response = await tourGrpcClient.batchUpdateStatus({
      updates: updates.map((update: any) => ({
        tour_id: update.tourId,
        status: update.status
      })),
      author_id: req.user.id
    });
    
    if (response.success) {
      res.json({
        message: response.message,
        updated_count: response.updated_count
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway batch status update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.put('/:id', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, difficulty, tags, price, transportTimes } = req.body;

    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can update tours' });
    }

    console.log('API Gateway: Processing update tour via HTTP proxy');
    
    // Forward to tour-service HTTP endpoint
    const response = await axios.put(`http://localhost:3005/api/tours/${id}`, {
      name,
      description,
      difficulty,
      tags,
      price,
      transportTimes
    }, {
      headers: { 
        Authorization: `Bearer ${req.headers.authorization?.split(' ')[1]}`,
        'Content-Type': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway update tour error:', error);
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.put('/:id/publish', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { id } = req.params;

    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can publish tours' });
    }

    console.log('API Gateway: Processing publish tour via HTTP proxy');
    
    const response = await axios.put(`http://localhost:3005/api/tours/${id}/publish`, {}, {
      headers: { 
        Authorization: `Bearer ${req.headers.authorization?.split(' ')[1]}`,
        'Content-Type': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway publish tour error:', error);
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

router.put('/:id/archive', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { id } = req.params;

    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can archive tours' });
    }

    console.log('API Gateway: Processing archive tour via HTTP proxy');
    
    const response = await axios.put(`http://localhost:3005/api/tours/${id}/archive`, {}, {
      headers: { 
        Authorization: `Bearer ${req.headers.authorization?.split(' ')[1]}`,
        'Content-Type': 'application/json'
      }
    });
    
    res.json(response.data);
  } catch (error: any) {
    console.error('API Gateway archive tour error:', error);
    if (error.response) {
      res.status(error.response.status).json(error.response.data);
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

// gRPC Create tour endpoint
router.post('/grpc/tours', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { name, description, difficulty, tags, price, transportTimes } = req.body;
    
    if (!name || !description || !difficulty) {
      return res.status(400).json({ error: 'Name, description, and difficulty are required' });
    }

    console.log("DEBUG: ",req.user, " ",req.user.role," ")
    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can create tours' });
    }

    console.log('API Gateway: Processing gRPC create tour request');
    const response = await tourGrpcClient.createTour({
      name,
      description,
      difficulty,
      tags: tags || [],
      price: price || 0,
      transport_times: transportTimes?.map((tt: any) => ({
        type: tt.type,
        minutes: tt.minutes
      })) || [],
      author_id: req.user.id,
      author_name: req.user.username
    });
    
    if (response.success) {
      res.status(201).json({
        message: response.message,
        tour: response.tour
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC create tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Get single tour endpoint
router.get('/grpc/tours/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    let userId = undefined;
    
    // Try to get user ID from token if provided
    const token = req.headers.authorization?.split(' ')[1];
    if (token) {
      try {
        const authResponse = await authGrpcClient.verifyToken(token);
        if (authResponse.valid) {
          userId = authResponse.user.id;
        }
      } catch (err) {
        // Token invalid, continue without user ID
      }
    }

    console.log('API Gateway: Processing gRPC get tour request');
    const response = await tourGrpcClient.getTour(id, userId);
    
    if (response.success) {
      res.json(response.tour);
    } else {
      res.status(404).json({
        error: response.error
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC get tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Get tours list endpoint
router.get('/grpc/tours', async (req: Request, res: Response) => {
  try {
    const { status, authorId, difficulty, limit, offset } = req.query;
    
    console.log('API Gateway: Processing gRPC get tours request');
    const response = await tourGrpcClient.getTours({
      status: status as string,
      author_id: authorId ? parseInt(authorId as string) : undefined,
      difficulty: difficulty as string,
      limit: limit ? parseInt(limit as string) : undefined,
      offset: offset ? parseInt(offset as string) : undefined
    });
    
    res.json({
      tours: response.tours,
      count: response.tours?.length || 0,
      totalCount: response.total_count
    });
  } catch (error) {
    console.error('API Gateway gRPC get tours error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Update tour endpoint
router.put('/grpc/tours/:id', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, difficulty, tags, price, transportTimes } = req.body;

    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can update tours' });
    }

    console.log('API Gateway: Processing gRPC update tour request');
    const response = await tourGrpcClient.updateTour({
      tour_id: id,
      name,
      description,
      difficulty,
      tags,
      price,
      transport_times: transportTimes?.map((tt: any) => ({
        type: tt.type,
        minutes: tt.minutes
      })),
      author_id: req.user.id
    });
    
    if (response.success) {
      res.json({
        message: response.message,
        tour: response.tour
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC update tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// gRPC Publish tour endpoint
router.put('/grpc/tours/:id/publish', jsonParser, verifyTokenGrpc, async (req: any, res: Response) => {
  try {
    const { id } = req.params;

    if (req.user.role !== 'guide') {
      return res.status(403).json({ error: 'Only guides can publish tours' });
    }

    console.log('API Gateway: Processing gRPC publish tour request');
    const response = await tourGrpcClient.publishTour(id, req.user.id);
    
    if (response.success) {
      res.json({
        message: response.message,
        tour: response.tour
      });
    } else {
      res.status(400).json({
        error: response.message
      });
    }
  } catch (error) {
    console.error('API Gateway gRPC publish tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;