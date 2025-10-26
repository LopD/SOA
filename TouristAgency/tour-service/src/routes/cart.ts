import { Router, Request, Response } from 'express';
import { ShoppingCart, Tour, TourPurchaseToken } from '../models';
import { verifyToken, requireRole } from '../auth';
import crypto from 'crypto';

const router = Router();

// Get shopping cart for current tourist (function 16)
router.get('/', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    let cart = await ShoppingCart.findOne({ touristId: req.user!.id });
    if (!cart) {
      cart = new ShoppingCart({
        touristId: req.user!.id,
        items: [],
        totalPrice: 0
      });
      await cart.save();
    }
    res.json(cart);
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add tour to cart (function 16)
router.post('/add', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const { tourId } = req.body;
    
    const tour = await Tour.findById(tourId);
    if (!tour) {
      return res.status(404).json({ error: 'Tour not found' });
    }

    if (tour.status !== 'published') {
      return res.status(400).json({ error: 'Only published tours can be added to cart' });
    }

    let cart = await ShoppingCart.findOne({ touristId: req.user!.id });
    if (!cart) {
      cart = new ShoppingCart({
        touristId: req.user!.id,
        items: [],
        totalPrice: 0
      });
    }

    // Check if tour already in cart
    const existingItem = cart.items.find(item => item.tourId === tourId);
    if (existingItem) {
      return res.status(400).json({ error: 'Tour already in cart' });
    }

    cart.items.push({
      tourId: (tour._id as any).toString(),
      tourName: tour.name,
      price: tour.price
    } as any);

    // Recalculate total price
    cart.totalPrice = cart.items.reduce((total, item) => total + item.price, 0);
    await cart.save();

    res.json({ message: 'Tour added to cart', cart });
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Remove tour from cart (function 16)
router.delete('/remove/:tourId', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const cart = await ShoppingCart.findOne({ touristId: req.user!.id });
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found' });
    }

    cart.items = cart.items.filter(item => item.tourId !== req.params.tourId);
    cart.totalPrice = cart.items.reduce((total, item) => total + item.price, 0);
    await cart.save();

    res.json({ message: 'Tour removed from cart', cart });
  } catch (error) {
    console.error('Remove from cart error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Checkout cart (function 16)
router.post('/checkout', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const cart = await ShoppingCart.findOne({ touristId: req.user!.id });
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    const tokens = [];
    
    // Generate purchase tokens for each item
    for (const item of cart.items) {
      const token = crypto.randomBytes(32).toString('hex');
      const purchaseToken = new TourPurchaseToken({
        touristId: req.user!.id,
        tourId: item.tourId,
        token,
        purchaseDate: new Date()
      });
      await purchaseToken.save();
      tokens.push({
        tourId: item.tourId,
        tourName: item.tourName,
        token
      });
    }

    // Clear cart after checkout
    cart.items = [];
    cart.totalPrice = 0;
    await cart.save();

    res.json({ 
      message: 'Checkout successful', 
      purchaseTokens: tokens,
      totalAmount: cart.totalPrice 
    });
  } catch (error) {
    console.error('Checkout error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get purchased tours (function 16)
router.get('/purchased', verifyToken, requireRole(['tourist']), async (req: Request, res: Response) => {
  try {
    const tokens = await TourPurchaseToken.find({ touristId: req.user!.id });
    const tourIds = tokens.map(token => token.tourId);
    const tours = await Tour.find({ _id: { $in: tourIds } });
    
    res.json({ 
      tours, 
      count: tours.length,
      tokens: tokens.map(t => ({ tourId: t.tourId, token: t.token, purchaseDate: t.purchaseDate }))
    });
  } catch (error) {
    console.error('Get purchased tours error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;