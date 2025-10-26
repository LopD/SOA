import mongoose, { Schema, Document } from 'mongoose';

// Transport Types
export type TransportType = 'walking' | 'bike' | 'car';

export interface ITransportTime {
  type: TransportType;
  minutes: number;
}

// Tour Model (functions 10, 11, 15, 16, 17)
export interface ITour extends Document {
  name: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  status: 'draft' | 'published' | 'archived';
  price: number;
  authorId: number;
  authorName: string;
  keyPoints: IKeyPoint[];
  reviews: IReview[];
  distanceKm?: number;
  transportTimes: ITransportTime[];
  publishedAt?: Date;
  archivedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Key Point Model (function 11)
export interface IKeyPoint extends Document {
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  image?: string;
  order: number;
}

// Review Model (function 12)
export interface IReview extends Document {
  rating: number; // 1-5
  comment: string;
  touristId: number;
  touristName: string;
  visitDate: Date;
  images: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Tourist Position Model (function 14)
export interface ITouristPosition extends Document {
  touristId: number;
  touristName: string;
  latitude: number;
  longitude: number;
  timestamp: Date;
}

// Shopping Cart Models (function 16)
export interface IOrderItem extends Document {
  tourId: string;
  tourName: string;
  price: number;
}

export interface IShoppingCart extends Document {
  touristId: number;
  items: IOrderItem[];
  totalPrice: number;
  createdAt: Date;
  updatedAt: Date;
}

// Tour Purchase Token (function 16)
export interface ITourPurchaseToken extends Document {
  touristId: number;
  tourId: string;
  token: string;
  purchaseDate: Date;
  expiresAt?: Date;
}

// Tour Execution Session (function 17)
export interface ITourExecution extends Document {
  touristId: number;
  tourId: string;
  status: 'active' | 'completed' | 'abandoned';
  startedAt: Date;
  completedAt?: Date;
  abandonedAt?: Date;
  lastActivity: Date;
  completedKeyPoints: {
    keyPointId: string;
    completedAt: Date;
    latitude: number;
    longitude: number;
  }[];
  currentPosition?: {
    latitude: number;
    longitude: number;
    timestamp: Date;
  };
}

const KeyPointSchema = new Schema<IKeyPoint>({
  name: { type: String, required: true },
  description: { type: String, required: true },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  image: { type: String },
  order: { type: Number, required: true, min: 0 }
});

const ReviewSchema = new Schema<IReview>({
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true },
  touristId: { type: Number, required: true },
  touristName: { type: String, required: true },
  visitDate: { type: Date, required: true },
  images: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const TransportTimeSchema = new Schema<ITransportTime>({
  type: { 
    type: String, 
    enum: ['walking', 'bike', 'car'], 
    required: true 
  },
  minutes: { type: Number, required: true, min: 1 }
});

const TourSchema = new Schema<ITour>({
  name: { type: String, required: true },
  description: { type: String, required: true },
  difficulty: { 
    type: String, 
    enum: ['easy', 'medium', 'hard'], 
    required: true 
  },
  tags: [{ type: String }],
  status: { 
    type: String, 
    enum: ['draft', 'published', 'archived'], 
    default: 'draft' 
  },
  price: { type: Number, default: 0, min: 0 },
  authorId: { type: Number, required: true },
  authorName: { type: String, required: true },
  keyPoints: [KeyPointSchema],
  reviews: [ReviewSchema],
  distanceKm: { type: Number, min: 0 },
  transportTimes: [TransportTimeSchema],
  publishedAt: { type: Date },
  archivedAt: { type: Date },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const TouristPositionSchema = new Schema<ITouristPosition>({
  touristId: { type: Number, required: true, unique: true },
  touristName: { type: String, required: true },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  timestamp: { type: Date, default: Date.now }
});

// Update the updatedAt field before saving
TourSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

ReviewSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

TouristPositionSchema.pre('save', function(next) {
  this.timestamp = new Date();
  next();
});

const OrderItemSchema = new Schema<IOrderItem>({
  tourId: { type: String, required: true },
  tourName: { type: String, required: true },
  price: { type: Number, required: true, min: 0 }
});

const ShoppingCartSchema = new Schema<IShoppingCart>({
  touristId: { type: Number, required: true, unique: true },
  items: [OrderItemSchema],
  totalPrice: { type: Number, default: 0, min: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const TourPurchaseTokenSchema = new Schema<ITourPurchaseToken>({
  touristId: { type: Number, required: true },
  tourId: { type: String, required: true },
  token: { type: String, required: true, unique: true },
  purchaseDate: { type: Date, default: Date.now },
  expiresAt: { type: Date }
});

const TourExecutionSchema = new Schema<ITourExecution>({
  touristId: { type: Number, required: true },
  tourId: { type: String, required: true },
  status: { 
    type: String, 
    enum: ['active', 'completed', 'abandoned'], 
    default: 'active' 
  },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date },
  abandonedAt: { type: Date },
  lastActivity: { type: Date, default: Date.now },
  completedKeyPoints: [{
    keyPointId: { type: String, required: true },
    completedAt: { type: Date, required: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true }
  }],
  currentPosition: {
    latitude: { type: Number },
    longitude: { type: Number },
    timestamp: { type: Date }
  }
});

ShoppingCartSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

TourExecutionSchema.pre('save', function(next) {
  this.lastActivity = new Date();
  next();
});

export const Tour = mongoose.model<ITour>('Tour', TourSchema);
export const TouristPosition = mongoose.model<ITouristPosition>('TouristPosition', TouristPositionSchema);
export const ShoppingCart = mongoose.model<IShoppingCart>('ShoppingCart', ShoppingCartSchema);
export const TourPurchaseToken = mongoose.model<ITourPurchaseToken>('TourPurchaseToken', TourPurchaseTokenSchema);
export const TourExecution = mongoose.model<ITourExecution>('TourExecution', TourExecutionSchema);