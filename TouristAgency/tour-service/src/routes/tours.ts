import { Router, Request, Response } from 'express';
import { Tour, TourPurchaseToken } from '../models';
import { verifyToken, requireRole } from '../auth';
import { CreateTourRequest, UpdateTourRequest } from '../types';
import { calculateTourDistance } from '../utils/distance';

const router = Router();

// Get all tours (public) - Function 16 visibility restrictions
router.get('/', async (req: Request, res: Response) => {
  try {
    const { status, authorId, difficulty } = req.query;
    const filter: any = {};
    
    // Only show published tours to public (tourists see only published, not draft/archived)
    if (status) {
      filter.status = status;
    } else {
      filter.status = 'published'; // Default to only published tours
    }
    
    if (authorId) filter.authorId = parseInt(authorId as string);
    if (difficulty) filter.difficulty = difficulty;

    const tours = await Tour.find(filter).sort({ createdAt: -1 });
    
    // For tourists, limit visible information (function 16)
    const limitedTours = tours.map(tour => {
      const limited = {
        _id: tour._id,
        name: tour.name,
        description: tour.description,
        difficulty: tour.difficulty,
        tags: tour.tags,
        status: tour.status,
        price: tour.price,
        authorName: tour.authorName,
        distanceKm: tour.distanceKm,
        transportTimes: tour.transportTimes,
        publishedAt: tour.publishedAt,
        keyPoints: tour.keyPoints.length > 0 ? [tour.keyPoints[0]] : [], // Only first key point
        reviews: tour.reviews, // All reviews visible
        createdAt: tour.createdAt
      };
      return limited;
    });

    res.json({ tours: limitedTours, count: limitedTours.length });
  } catch (error) {
    console.error('Get tours error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get tour by ID with purchase check (function 16)
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    // Check if user is authenticated and if they purchased the tour
    let isPurchased = false;
    if (req.headers.authorization) {
      try {
        // Extract user info from token (simplified check)
        const token = req.headers.authorization.replace('Bearer ', '');
        // Note: In production, you'd validate the token properly
        // For now, we'll check if there's a purchase token for this user/tour
        
        // This is a simplified approach - you'd need to decode the JWT to get user ID
        // const decoded = jwt.verify(token, process.env.JWT_SECRET);
        // const userId = decoded.userId;
        
        // For now, we'll assume the request has user info if authenticated
        const authHeader = req.headers.authorization;
        if (authHeader) {
          // Simplified: we'll add a query param or check differently
          // isPurchased = await TourPurchaseToken.findOne({ tourId: req.params.id, userId });
        }
      } catch (err) {
        // Token invalid, treat as not purchased
      }
    }

    // If tour is published or if user is the author, show full details
    // Otherwise, show limited information
    if (tour.status !== 'published' && tour.status !== 'archived') {
      return res.status(404).json({ error: 'Tour not found' });
    }

    // For non-purchased tours, limit key points to first one only
    if (!isPurchased) {
      const limitedTour = {
        ...tour.toObject(),
        keyPoints: tour.keyPoints.length > 0 ? [tour.keyPoints[0]] : []
      };
      res.json(limitedTour);
    } else {
      // Show full tour details for purchased tours
      res.json(tour);
    }
  } catch (error) {
    console.error('Get tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create tour (authors only) - Function 10
router.post('/', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const { name, description, difficulty, tags, price, transportTimes }: CreateTourRequest = req.body;

    if (!name || !description || !difficulty) {
      return res.status(400).json({ error: 'Name, description, and difficulty are required' });
    }

    const tour = new Tour({
      name,
      description,
      difficulty,
      tags: tags || [],
      status: 'draft',
      price: price || 0,
      authorId: req.user!.id,
      authorName: req.user!.username,
      keyPoints: [],
      reviews: [],
      transportTimes: transportTimes || []
    });

    await tour.save();
    res.status(201).json(tour);
  } catch (error) {
    console.error('Create tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update tour (author only)
router.put('/:id', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only author can update this tour' });
    }

    const updates: UpdateTourRequest = req.body;
    Object.assign(tour, updates);
    await tour.save();

    res.json(tour);
  } catch (error) {
    console.error('Update tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete tour (author only)
router.delete('/:id', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only author can delete this tour' });
    }

    await Tour.findByIdAndDelete(req.params.id);
    res.json({ message: 'Tour deleted successfully' });
  } catch (error) {
    console.error('Delete tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get tours by current author
router.get('/my/tours', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tours = await Tour.find({ authorId: req.user!.id }).sort({ createdAt: -1 });
    res.json({ tours, count: tours.length });
  } catch (error) {
    console.error('Get my tours error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Publish tour (function 15)
router.put('/:id/publish', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only author can publish this tour' });
    }

    if (tour.status !== 'draft') {
      return res.status(400).json({ error: 'Only draft tours can be published' });
    }

    // Validation for publishing
    if (!tour.name || !tour.description || !tour.difficulty) {
      return res.status(400).json({ error: 'Tour must have name, description, and difficulty' });
    }

    if (tour.keyPoints.length < 2) {
      return res.status(400).json({ error: 'Tour must have at least 2 key points' });
    }

    // Calculate distance and auto-generate transport times
    tour.distanceKm = calculateTourDistance(tour.keyPoints);
    
    // Auto-generate transport times if not already set
    if (!tour.transportTimes || tour.transportTimes.length === 0) {
      const speeds = { walking: 5, bike: 15, car: 30 }; // km/h
      tour.transportTimes = [
        { type: 'walking', minutes: Math.ceil((tour.distanceKm / speeds.walking) * 60) },
        { type: 'bike', minutes: Math.ceil((tour.distanceKm / speeds.bike) * 60) },
        { type: 'car', minutes: Math.ceil((tour.distanceKm / speeds.car) * 60) }
      ];
    }
    
    tour.status = 'published';
    tour.publishedAt = new Date();
    await tour.save();

    res.json({ message: 'Tour published successfully', tour });
  } catch (error) {
    console.error('Publish tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Archive tour (function 15)
router.put('/:id/archive', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only author can archive this tour' });
    }

    if (tour.status !== 'published') {
      return res.status(400).json({ error: 'Only published tours can be archived' });
    }

    tour.status = 'archived';
    tour.archivedAt = new Date();
    await tour.save();

    res.json({ message: 'Tour archived successfully', tour });
  } catch (error) {
    console.error('Archive tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Reactivate archived tour (function 15)
router.put('/:id/reactivate', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only author can reactivate this tour' });
    }

    if (tour.status !== 'archived') {
      return res.status(400).json({ error: 'Only archived tours can be reactivated' });
    }

    tour.status = 'published';
    tour.archivedAt = undefined;
    await tour.save();

    res.json({ message: 'Tour reactivated successfully', tour });
  } catch (error) {
    console.error('Reactivate tour error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Batch update tour statuses (function 15)
router.put('/batch-status', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const { updates } = req.body; // Array of {tourId, status}

    if (!updates || !Array.isArray(updates)) {
      return res.status(400).json({ error: 'Updates array is required' });
    }

    let updatedCount = 0;
    const errors = [];

    for (const update of updates) {
      try {
        const tour = await Tour.findById(update.tourId);
        
        if (!tour) {
          errors.push(`Tour ${update.tourId} not found`);
          continue;
        }

        if (tour.authorId !== req.user!.id) {
          errors.push(`Not authorized to update tour ${update.tourId}`);
          continue;
        }

        if (!['draft', 'published', 'archived'].includes(update.status)) {
          errors.push(`Invalid status '${update.status}' for tour ${update.tourId}`);
          continue;
        }

        // Update status
        const oldStatus = tour.status;
        tour.status = update.status;

        // Set timestamps based on status change
        if (update.status === 'published' && oldStatus === 'draft') {
          // Auto-generate transport times if not already set
          if (!tour.transportTimes || tour.transportTimes.length === 0) {
            tour.distanceKm = calculateTourDistance(tour.keyPoints);
            const speeds = { walking: 5, bike: 15, car: 30 }; // km/h
            tour.transportTimes = [
              { type: 'walking', minutes: Math.ceil((tour.distanceKm / speeds.walking) * 60) },
              { type: 'bike', minutes: Math.ceil((tour.distanceKm / speeds.bike) * 60) },
              { type: 'car', minutes: Math.ceil((tour.distanceKm / speeds.car) * 60) }
            ];
          }
          tour.publishedAt = new Date();
        } else if (update.status === 'archived' && oldStatus !== 'archived') {
          tour.archivedAt = new Date();
        }

        await tour.save();
        updatedCount++;
      } catch (error) {
        errors.push(`Error updating tour ${update.tourId}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }

    res.json({
      message: `Updated ${updatedCount} tours${errors.length > 0 ? '. Errors: ' + errors.join('; ') : ''}`,
      updated_count: updatedCount,
      success: true
    });
  } catch (error) {
    console.error('Batch status update error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add/update transport times (function 15)
router.put('/:id/transport-times', verifyToken, requireRole(['guide']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.id);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.authorId !== req.user!.id) {
      return res.status(403).json({ error: 'Only author can update transport times' });
    }

    const { transportTimes } = req.body;
    if (!Array.isArray(transportTimes)) {
      return res.status(400).json({ error: 'Transport times must be an array' });
    }

    // Validate transport times
    for (const time of transportTimes) {
      if (!time.type || !['walking', 'bike', 'car'].includes(time.type)) {
        return res.status(400).json({ error: 'Invalid transport type. Must be walking, bike, or car' });
      }
      if (!time.minutes || time.minutes < 1) {
        return res.status(400).json({ error: 'Transport time minutes must be a positive number' });
      }
    }

    tour.transportTimes = transportTimes;
    await tour.save();

    res.json({ message: 'Transport times updated successfully', tour });
  } catch (error) {
    console.error('Update transport times error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;