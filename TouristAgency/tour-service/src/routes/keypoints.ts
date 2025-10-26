import { Router, Request, Response } from 'express';
import multer from 'multer';
import { Tour } from '../models';
import { verifyToken, requireRole } from '../auth';
import { CreateKeyPointRequest, UpdateKeyPointRequest } from '../types';
import { calculateTourDistance } from '../utils/distance';

const router = Router({ mergeParams: true }); // To access tourId from parent route

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/keypoints/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'keypoint-' + uniqueSuffix + '.' + file.originalname.split('.').pop());
  }
});

const upload = multer({ 
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Get all key points for a tour
router.get('/', async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    res.json({ keyPoints: tour.keyPoints, count: tour.keyPoints.length });
  } catch (error) {
    console.error('Get key points error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single key point
router.get('/:keypointId', async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const keyPoint = (tour.keyPoints as any).id(req.params.keypointId);
    if (!keyPoint) {
      return res.status(404).json({ error: 'Key point not found' });
    }

    res.json(keyPoint);
  } catch (error) {
    console.error('Get key point error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create key point (author only) - Function 11
router.post('/', verifyToken, requireRole(['guide']), upload.single('image'), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only tour author can add key points' });
    }

    const { name, description, latitude, longitude, order }: CreateKeyPointRequest = req.body;

    if (!name || !description || latitude === undefined || longitude === undefined || order === undefined) {
      return res.status(400).json({ error: 'Name, description, latitude, longitude, and order are required' });
    }

    // Validate coordinates
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      return res.status(400).json({ error: 'Invalid coordinates' });
    }

    const keyPoint = {
      name,
      description,
      latitude: parseFloat(latitude.toString()),
      longitude: parseFloat(longitude.toString()),
      order: parseInt(order.toString()),
      image: req.file ? `/uploads/keypoints/${req.file.filename}` : undefined
    };

    tour.keyPoints.push(keyPoint as any);
    
    // Recalculate distance if there are multiple key points
    if (tour.keyPoints.length > 1) {
      tour.distanceKm = calculateTourDistance(tour.keyPoints);
    } else {
      tour.distanceKm = 0; // Reset distance if only one keypoint
    }
    
    await tour.save();

    const newKeyPoint = tour.keyPoints[tour.keyPoints.length - 1];
    res.status(201).json({
      ...newKeyPoint.toObject(),
      tourDistance: tour.distanceKm
    });
  } catch (error) {
    console.error('Create key point error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update key point (author only) - Function 13
router.put('/:keypointId', verifyToken, requireRole(['guide']), upload.single('image'), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only tour author can update key points' });
    }

    const keyPoint = (tour.keyPoints as any).id(req.params.keypointId);
    if (!keyPoint) {
      return res.status(404).json({ error: 'Key point not found' });
    }

    const updates: UpdateKeyPointRequest = req.body;

    if (updates.name) keyPoint.name = updates.name;
    if (updates.description) keyPoint.description = updates.description;
    if (updates.latitude !== undefined) {
      if (updates.latitude < -90 || updates.latitude > 90) {
        return res.status(400).json({ error: 'Invalid latitude' });
      }
      keyPoint.latitude = updates.latitude;
    }
    if (updates.longitude !== undefined) {
      if (updates.longitude < -180 || updates.longitude > 180) {
        return res.status(400).json({ error: 'Invalid longitude' });
      }
      keyPoint.longitude = updates.longitude;
    }
    if (updates.order !== undefined) keyPoint.order = updates.order;

    if (req.file) {
      keyPoint.image = `/uploads/keypoints/${req.file.filename}`;
    }

    // Recalculate distance after updating keypoint coordinates
    if (tour.keyPoints.length > 1) {
      tour.distanceKm = calculateTourDistance(tour.keyPoints);
    } else {
      tour.distanceKm = 0;
    }

    await tour.save();
    res.json({
      ...keyPoint.toObject(),
      tourDistance: tour.distanceKm
    });
  } catch (error) {
    console.error('Update key point error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete key point (author only) - Function 13
router.delete('/:keypointId', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only tour author can delete key points' });
    }

    const keyPoint = (tour.keyPoints as any).id(req.params.keypointId);
    if (!keyPoint) {
      return res.status(404).json({ error: 'Key point not found' });
    }

    keyPoint.deleteOne();
    
    // Recalculate distance after deleting keypoint
    if (tour.keyPoints.length > 1) {
      tour.distanceKm = calculateTourDistance(tour.keyPoints);
    } else {
      tour.distanceKm = 0;
    }
    
    await tour.save();

    res.json({ 
      message: 'Key point deleted successfully',
      tourDistance: tour.distanceKm
    });
  } catch (error) {
    console.error('Delete key point error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;