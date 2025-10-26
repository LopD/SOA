import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import connectDatabase from './database';
import tourRoutes from './routes/tours';
import keypointRoutes from './routes/keypoints';
import reviewRoutes from './routes/reviews';
import positionRoutes from './routes/position';
import cartRoutes from './routes/cart';
import executionRoutes from './routes/execution';
import { startTourGrpcServer } from './grpc-server';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3005;

// Create upload directories if they don't exist
const uploadDirs = ['uploads', 'uploads/keypoints', 'uploads/reviews'];
uploadDirs.forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// Routes
app.use('/api/tours', tourRoutes);
app.use('/api/tours/:tourId/keypoints', keypointRoutes);
app.use('/api/tours/:tourId/reviews', reviewRoutes);
app.use('/api/position', positionRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/execution', executionRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'tour-service' });
});

// Start server
const startServer = async () => {
  try {
    await connectDatabase();
    console.log('MongoDB connection established');

    // Start HTTP server
    app.listen(PORT, () => {
      console.log(`Tour HTTP service running on port ${PORT}`);
    });
    
    // Start gRPC server
    const GRPC_PORT = process.env.GRPC_PORT ? parseInt(process.env.GRPC_PORT) : 50052;
    startTourGrpcServer(GRPC_PORT);
    
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();