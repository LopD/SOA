import { Router, Request, Response } from 'express';
import { purchaseTourSaga, SagaContext } from '../saga/purchase-tour-saga';
import { authGrpcClient } from '../grpc-clients/auth-client';

const router = Router();

// Middleware to verify token and extract user info
const verifyTokenSaga = async (req: any, res: Response, next: any) => {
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

// SAGA: Purchase Tour Endpoint
router.post('/purchase-tour', verifyTokenSaga, async (req: any, res: Response) => {
  try {
    const { tourId } = req.body;
    
    if (!tourId) {
      return res.status(400).json({ error: 'Tour ID is required' });
    }

    if (req.user.role !== 'tourist') {
      return res.status(403).json({ error: 'Only tourists can purchase tours' });
    }

    console.log(`🛒 SAGA API: User ${req.user.id} (${req.user.username}) attempting to purchase tour ${tourId}`);

    // Create SAGA context
    const sagaContext: SagaContext = {
      userId: req.user.id,
      tourId: tourId,
      amount: 0, // Will be set during validation step
      userToken: req.headers.authorization?.split(' ')[1] || ''
    };

    // Execute the SAGA
    const result = await purchaseTourSaga.execute(sagaContext);

    if (result.success) {
      res.status(201).json({
        message: result.message,
        purchase: result.data
      });
    } else {
      res.status(400).json({
        error: result.message,
        details: result.error
      });
    }

  } catch (error) {
    console.error('SAGA API: Purchase tour error:', error);
    res.status(500).json({ 
      error: 'Internal server error during tour purchase',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// SAGA: Get Purchase Status (for monitoring)
router.get('/purchase-status/:purchaseId', verifyTokenSaga, async (req: any, res: Response) => {
  try {
    const { purchaseId } = req.params;
    
    // In real implementation, this would query purchase database
    // For demo purposes, we'll return a mock response
    res.json({
      purchaseId: purchaseId,
      status: 'completed',
      userId: req.user.id,
      timestamp: new Date().toISOString(),
      message: 'This is a demo endpoint for SAGA monitoring'
    });

  } catch (error) {
    console.error('SAGA API: Get purchase status error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// SAGA: Health Check
router.get('/health', (req: Request, res: Response) => {
  res.json({
    service: 'SAGA Purchase Service',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    features: [
      'Tour Purchase SAGA Pattern',
      'Distributed Transaction Management',
      'Compensating Actions',
      'Multi-service Orchestration'
    ]
  });
});

export default router;