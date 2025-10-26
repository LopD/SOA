import { Router, Request, Response } from 'express';
import multer from 'multer';
import { Tour, TourPurchaseToken } from '../models';
import { verifyToken, requireRole } from '../auth';
import { CreateReviewRequest } from '../types';

const router = Router({ mergeParams: true }); // To access tourId from parent route

// Configure multer for review image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/reviews/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'review-' + uniqueSuffix + '.' + file.originalname.split('.').pop());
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

// Get all reviews for a tour
router.get('/', async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const reviews = tour.reviews.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    
    // Calculate average rating
    const averageRating = reviews.length > 0 
      ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length 
      : 0;

    res.json({ 
      reviews, 
      count: reviews.length,
      averageRating: Math.round(averageRating * 10) / 10 
    });
  } catch (error) {
    console.error('Get reviews error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single review
router.get('/:reviewId', async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const review = (tour.reviews as any).id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    res.json(review);
  } catch (error) {
    console.error('Get review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create review (tourists only) - Function 12
router.post('/', verifyToken, requireRole(['tourist']), upload.array('images', 5), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    // Check if tourist already reviewed this tour
    const existingReview = tour.reviews.find(review => review.touristId === req.user!.id);
    if (existingReview) {
      return res.status(400).json({ error: 'You have already reviewed this tour' });
    }

    // Check if tourist has purchased this tour (Function 12 requirement)
    const purchaseToken = await TourPurchaseToken.findOne({ 
      touristId: req.user!.id, 
      tourId: req.params.tourId 
    });
    if (!purchaseToken) {
      return res.status(403).json({ error: 'You must purchase the tour before leaving a review' });
    }

    const { rating, comment, visitDate }: CreateReviewRequest = req.body;

    if (!rating || !comment || !visitDate) {
      return res.status(400).json({ error: 'Rating, comment, and visit date are required' });
    }

    // Validate rating
    const ratingNum = parseInt(rating.toString());
    if (ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5' });
    }

    // Validate visit date
    const visitDateObj = new Date(visitDate);
    if (isNaN(visitDateObj.getTime())) {
      return res.status(400).json({ error: 'Invalid visit date' });
    }

    // Process uploaded images
    const imageFilenames = req.files && Array.isArray(req.files) 
      ? req.files.map(file => `/uploads/reviews/${file.filename}`)
      : [];

    const review = {
      rating: ratingNum,
      comment,
      touristId: req.user!.id,
      touristName: req.user!.username,
      visitDate: visitDateObj,
      images: imageFilenames,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    tour.reviews.push(review as any);
    await tour.save();

    const newReview = tour.reviews[tour.reviews.length - 1];
    res.status(201).json(newReview);
  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update review (review author only)
router.put('/:reviewId', verifyToken, requireRole(['tourist']), upload.array('images', 5), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const review = (tour.reviews as any).id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (review.touristId !== req.user!.id) {
      return res.status(403).json({ error: 'Only review author can update this review' });
    }

    const { rating, comment, visitDate } = req.body;

    if (rating) {
      const ratingNum = parseInt(rating.toString());
      if (ratingNum < 1 || ratingNum > 5) {
        return res.status(400).json({ error: 'Rating must be between 1 and 5' });
      }
      review.rating = ratingNum;
    }

    if (comment) review.comment = comment;
    
    if (visitDate) {
      const visitDateObj = new Date(visitDate);
      if (isNaN(visitDateObj.getTime())) {
        return res.status(400).json({ error: 'Invalid visit date' });
      }
      review.visitDate = visitDateObj;
    }

    // Add new images if uploaded
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
      const newImageFilenames = req.files.map(file => `/uploads/reviews/${file.filename}`);
      review.images = [...review.images, ...newImageFilenames];
    }

    review.updatedAt = new Date();

    await tour.save();
    res.json(review);
  } catch (error) {
    console.error('Update review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete review (review author only)
router.delete('/:reviewId', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const tour = await Tour.findById(req.params.tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    const review = (tour.reviews as any).id(req.params.reviewId);
    if (!review) {
      return res.status(404).json({ error: 'Review not found' });
    }

    if (review.touristId !== req.user!.id) {
      return res.status(403).json({ error: 'Only review author can delete this review' });
    }

    review.deleteOne();
    await tour.save();

    res.json({ message: 'Review deleted successfully' });
  } catch (error) {
    console.error('Delete review error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;