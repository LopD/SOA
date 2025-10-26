import { Router, Request, Response } from 'express';
import { TouristPosition } from '../models';
import { verifyToken, requireRole } from '../auth';
import { UpdatePositionRequest } from '../types';

const router = Router();

// Get current tourist position - Function 14
router.get('/my-position', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const position = await TouristPosition.findOne({ touristId: req.user!.id });
    
    if (!position) {
      return res.status(404).json({ error: 'Position not set yet' });
    }

    res.json(position);
  } catch (error) {
    console.error('Get position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update tourist position (simulator) - Function 14
router.post('/update-position', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const { latitude, longitude }: UpdatePositionRequest = req.body;

    if (latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    // Validate coordinates
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }

    // Update or create position record
    const position = await TouristPosition.findOneAndUpdate(
      { touristId: req.user!.id },
      {
        touristId: req.user!.id,
        touristName: req.user!.username,
        latitude,
        longitude,
        timestamp: new Date()
      },
      { 
        upsert: true, 
        new: true,
        runValidators: true 
      }
    );

    res.json({
      message: 'Position updated successfully',
      position
    });
  } catch (error) {
    console.error('Update position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all tourist positions (for admin/debugging)
router.get('/all-positions', verifyToken, requireRole(['administrator']), async (req: Request, res: Response) => {
  try {
    const positions = await TouristPosition.find().sort({ timestamp: -1 });
    res.json({ positions, count: positions.length });
  } catch (error) {
    console.error('Get all positions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get positions of all tourists (for tour guides to see who's on tour)
router.get('/tourist-positions', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const positions = await TouristPosition.find()
      .sort({ timestamp: -1 })
      .select('touristName latitude longitude timestamp');
    
    res.json({ positions, count: positions.length });
  } catch (error) {
    console.error('Get tourist positions error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete position (reset location)
router.delete('/my-position', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const result = await TouristPosition.findOneAndDelete({ touristId: req.user!.id });
    
    if (!result) {
      return res.status(404).json({ error: 'Position not found' });
    }

    res.json({ message: 'Position deleted successfully' });
  } catch (error) {
    console.error('Delete position error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;