import { Router, Request, Response } from 'express';
import { Tour, TourExecution, TourPurchaseToken } from '../models';
import { verifyToken, requireRole } from '../auth';
import { calculateDistance } from '../utils/distance';

const router = Router();

// Start tour execution (function 17)
router.post('/start', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const { tourId, latitude, longitude } = req.body;
    
    const tour = await Tour.findById(tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.status === 'draft') {
      return res.status(400).json({ error: 'Cannot start draft tours' });
    }

    // Check if tour is purchased (Function 17 requirement)
    if (tour.status !== 'published' && tour.status !== 'archived') {
      return res.status(400).json({ error: 'Tour not available for execution' });
    }

    // Verify tourist has purchased this tour
    const purchaseToken = await TourPurchaseToken.findOne({ 
      touristId: req.user!.id, 
      tourId 
    });
    if (!purchaseToken) {
      return res.status(403).json({ error: 'You must purchase the tour before starting execution' });
    }

    // Check if there's already an active session
    const existingSession = await TourExecution.findOne({ 
      touristId: req.user!.id, 
      tourId, 
      status: 'active' 
    });
    
    if (existingSession) {
      return res.status(400).json({ error: 'Tour session already active' });
    }

    const session = new TourExecution({
      touristId: req.user!.id,
      tourId,
      status: 'active',
      startedAt: new Date(),
      lastActivity: new Date(),
      completedKeyPoints: [],
      currentPosition: {
        latitude,
        longitude,
        timestamp: new Date()
      }
    });

    await session.save();
    res.json({ message: 'Tour execution started', session });
  } catch (error) {
    console.error('Start tour execution error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Complete tour execution (function 17)
router.put('/:sessionId/complete', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const session = await TourExecution.findById(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Tour session not found' });
    }

    if (session.touristId !== req.user!.id) {
      return res.status(403).json({ error: 'Not your tour session' });
    }

    if (session.status !== 'active') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    session.status = 'completed';
    session.completedAt = new Date();
    session.lastActivity = new Date();
    await session.save();

    res.json({ message: 'Tour completed successfully', session });
  } catch (error) {
    console.error('Complete tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Abandon tour execution (function 17)
router.put('/:sessionId/abandon', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const session = await TourExecution.findById(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Tour session not found' });
    }

    if (session.touristId !== req.user!.id) {
      return res.status(403).json({ error: 'Not your tour session' });
    }

    if (session.status !== 'active') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    session.status = 'abandoned';
    session.abandonedAt = new Date();
    session.lastActivity = new Date();
    await session.save();

    res.json({ message: 'Tour abandoned', session });
  } catch (error) {
    console.error('Abandon tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update position and check key points (function 17)
router.post('/:sessionId/check-position', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const { latitude, longitude } = req.body;
    
    const session = await TourExecution.findById(req.params.sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Tour session not found' });
    }

    if (session.touristId !== req.user!.id) {
      return res.status(403).json({ error: 'Not your tour session' });
    }

    if (session.status !== 'active') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    const tour = await Tour.findById(session.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    // Update current position
    session.currentPosition = {
      latitude,
      longitude,
      timestamp: new Date()
    };
    session.lastActivity = new Date();

    const PROXIMITY_THRESHOLD_KM = 0.5; // 500 meters (testing mode - easier completion)
    let newKeyPointCompleted = false;
    
    // Check if near any uncompleted key points
    for (const keyPoint of tour.keyPoints) {
      const distance = calculateDistance(latitude, longitude, keyPoint.latitude, keyPoint.longitude);
      
      // Check if this key point is already completed
      const alreadyCompleted = session.completedKeyPoints.some(
        cp => cp.keyPointId === (keyPoint._id as any).toString()
      );
      
      if (!alreadyCompleted && distance <= PROXIMITY_THRESHOLD_KM) {
        session.completedKeyPoints.push({
          keyPointId: (keyPoint._id as any).toString(),
          completedAt: new Date(),
          latitude,
          longitude
        });
        newKeyPointCompleted = true;
        break; // Only complete one key point per check
      }
    }

    await session.save();

    res.json({ 
      session,
      newKeyPointCompleted,
      completedCount: session.completedKeyPoints.length,
      totalKeyPoints: tour.keyPoints.length
    });
  } catch (error) {
    console.error('Check position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get active tour sessions for current tourist
router.get('/active', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const sessions = await TourExecution.find({ 
      touristId: req.user!.id, 
      status: 'active' 
    }).sort({ startedAt: -1 });
    
    res.json({ sessions, count: sessions.length });
  } catch (error) {
    console.error('Get active sessions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Manual key point completion (testing feature)
router.post('/:sessionId/complete-keypoint/:keyPointId', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const { sessionId, keyPointId } = req.params;
    
    const session = await TourExecution.findById(sessionId);
    if (!session) {
      return res.status(404).json({ error: 'Tour session not found' });
    }

    if (session.touristId !== req.user!.id) {
      return res.status(403).json({ error: 'Not your tour session' });
    }

    if (session.status !== 'active') {
      return res.status(400).json({ error: 'Session is not active' });
    }

    const tour = await Tour.findById(session.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    // Check if key point exists in tour
    const keyPoint = tour.keyPoints.find(kp => (kp._id as any).toString() === keyPointId);
    if (!keyPoint) {
      return res.status(404).json({ error: 'Key point not found' });
    }

    // Check if key point is already completed
    const alreadyCompleted = session.completedKeyPoints.some(
      cp => cp.keyPointId === keyPointId
    );
    
    if (alreadyCompleted) {
      return res.status(400).json({ error: 'Key point already completed' });
    }

    // Add to completed key points
    session.completedKeyPoints.push({
      keyPointId,
      completedAt: new Date(),
      latitude: session.currentPosition?.latitude || 0,
      longitude: session.currentPosition?.longitude || 0
    });
    
    session.lastActivity = new Date();
    await session.save();

    res.json({ 
      message: 'Key point manually completed',
      session,
      completedCount: session.completedKeyPoints.length,
      totalKeyPoints: tour.keyPoints.length
    });
  } catch (error) {
    console.error('Manual complete key point error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get tour execution history
router.get('/history', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const sessions = await TourExecution.find({ 
      touristId: req.user!.id 
    }).sort({ startedAt: -1 });
    
    res.json({ sessions, count: sessions.length });
  } catch (error) {
    console.error('Get execution history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;