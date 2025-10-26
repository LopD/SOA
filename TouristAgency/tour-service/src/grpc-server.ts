import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import { Tour } from './models';
import { calculateTourDistance } from './utils/distance';

// Load the protobuf
const PROTO_PATH = path.join(__dirname, '../src/protos/tour.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const tourProto = grpc.loadPackageDefinition(packageDefinition).tour as any;

// Helper function to convert Mongoose tour to proto format
const tourToProto = (tour: any) => ({
  id: tour._id.toString(),
  name: tour.name,
  description: tour.description,
  difficulty: tour.difficulty,
  tags: tour.tags || [],
  status: tour.status,
  price: tour.price || 0,
  author_id: tour.authorId,
  author_name: tour.authorName,
  key_points: tour.keyPoints?.map((kp: any) => ({
    id: kp._id.toString(),
    name: kp.name,
    description: kp.description,
    latitude: kp.latitude,
    longitude: kp.longitude,
    image: kp.image || '',
    order: kp.order
  })) || [],
  reviews: tour.reviews?.map((review: any) => ({
    id: review._id.toString(),
    rating: review.rating,
    comment: review.comment,
    tourist_id: review.touristId,
    tourist_name: review.touristName,
    visit_date: review.visitDate?.toISOString() || '',
    images: review.images || [],
    created_at: review.createdAt?.toISOString() || '',
    updated_at: review.updatedAt?.toISOString() || ''
  })) || [],
  distance_km: tour.distanceKm || 0,
  transport_times: tour.transportTimes?.map((tt: any) => ({
    type: tt.type,
    minutes: tt.minutes
  })) || [],
  published_at: tour.publishedAt?.toISOString() || '',
  archived_at: tour.archivedAt?.toISOString() || '',
  created_at: tour.createdAt?.toISOString() || '',
  updated_at: tour.updatedAt?.toISOString() || ''
});

// gRPC service implementation
const tourService = {
  createTour: async (call: any, callback: any) => {
    try {
      console.log('gRPC CreateTour request received:', call.request);
      const { 
        name, 
        description, 
        difficulty, 
        tags, 
        price, 
        transport_times, 
        author_id, 
        author_name 
      } = call.request;
      
      if (!name || !description || !difficulty) {
        return callback(null, {
          success: false,
          message: 'Name, description, and difficulty are required'
        });
      }

      const tour = new Tour({
        name,
        description,
        difficulty,
        tags: tags || [],
        status: 'draft',
        price: price || 0,
        authorId: author_id,
        authorName: author_name,
        keyPoints: [],
        reviews: [],
        transportTimes: transport_times?.map((tt: any) => ({
          type: tt.type,
          minutes: tt.minutes
        })) || []
      });

      await tour.save();
      
      callback(null, {
        success: true,
        message: 'Tour created successfully',
        tour: tourToProto(tour)
      });
    } catch (error) {
      console.error('gRPC CreateTour error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  getTour: async (call: any, callback: any) => {
    try {
      console.log('gRPC GetTour request received:', call.request);
      const { tour_id, user_id } = call.request;
      
      const tour = await Tour.findById(tour_id);
      if (!tour) {
        return callback(null, {
          success: false,
          error: 'Tour not found'
        });
      }

      // Apply visibility restrictions (simplified version)
      let tourData = tourToProto(tour);
      
      // For non-purchased tours, limit key points to first one only
      if (tour.status === 'published' && !user_id) {
        tourData.key_points = tourData.key_points.slice(0, 1);
      }

      callback(null, {
        success: true,
        tour: tourData
      });
    } catch (error) {
      console.error('gRPC GetTour error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  updateTour: async (call: any, callback: any) => {
    try {
      console.log('gRPC UpdateTour request received:', call.request);
      const { 
        tour_id, 
        name, 
        description, 
        difficulty, 
        tags, 
        price, 
        transport_times, 
        author_id 
      } = call.request;
      
      const tour = await Tour.findById(tour_id);
      if (!tour) {
        return callback(null, {
          success: false,
          message: 'Tour not found'
        });
      }

      if (tour.authorId !== author_id) {
        return callback(null, {
          success: false,
          message: 'Only author can update this tour'
        });
      }

      // Update fields
      if (name) tour.name = name;
      if (description) tour.description = description;
      if (difficulty) tour.difficulty = difficulty;
      if (tags) tour.tags = tags;
      if (price !== undefined) tour.price = price;
      if (transport_times) {
        tour.transportTimes = transport_times.map((tt: any) => ({
          type: tt.type,
          minutes: tt.minutes
        }));
      }

      await tour.save();

      callback(null, {
        success: true,
        message: 'Tour updated successfully',
        tour: tourToProto(tour)
      });
    } catch (error) {
      console.error('gRPC UpdateTour error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  publishTour: async (call: any, callback: any) => {
    try {
      console.log('gRPC PublishTour request received:', call.request);
      const { tour_id, author_id } = call.request;
      
      const tour = await Tour.findById(tour_id);
      if (!tour) {
        return callback(null, {
          success: false,
          message: 'Tour not found'
        });
      }

      if (tour.authorId !== author_id) {
        return callback(null, {
          success: false,
          message: 'Only author can publish this tour'
        });
      }

      if (tour.status !== 'draft') {
        return callback(null, {
          success: false,
          message: 'Only draft tours can be published'
        });
      }

      // Validation for publishing
      if (!tour.name || !tour.description || !tour.difficulty) {
        return callback(null, {
          success: false,
          message: 'Tour must have name, description, and difficulty'
        });
      }

      if (tour.keyPoints.length < 2) {
        return callback(null, {
          success: false,
          message: 'Tour must have at least 2 key points'
        });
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

      callback(null, {
        success: true,
        message: 'Tour published successfully',
        tour: tourToProto(tour)
      });
    } catch (error) {
      console.error('gRPC PublishTour error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  archiveTour: async (call: any, callback: any) => {
    try {
      console.log('gRPC ArchiveTour request received:', call.request);
      const { tour_id, author_id } = call.request;
      
      const tour = await Tour.findById(tour_id);
      if (!tour) {
        return callback(null, {
          success: false,
          message: 'Tour not found'
        });
      }

      if (tour.authorId !== author_id) {
        return callback(null, {
          success: false,
          message: 'Only author can archive this tour'
        });
      }

      if (tour.status === 'archived') {
        return callback(null, {
          success: false,
          message: 'Tour is already archived'
        });
      }

      // Archive the tour
      tour.status = 'archived';
      tour.archivedAt = new Date();
      await tour.save();

      callback(null, {
        success: true,
        message: 'Tour archived successfully',
        tour: tourToProto(tour)
      });
    } catch (error) {
      console.error('gRPC ArchiveTour error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  batchUpdateStatus: async (call: any, callback: any) => {
    try {
      console.log('gRPC BatchUpdateStatus request received:', call.request);
      const { updates, author_id } = call.request;

      if (!updates || updates.length === 0) {
        return callback(null, {
          success: false,
          message: 'No updates provided'
        });
      }

      let updatedCount = 0;
      const errors = [];

      for (const update of updates) {
        try {
          const tour = await Tour.findById(update.tour_id);
          
          if (!tour) {
            errors.push(`Tour ${update.tour_id} not found`);
            continue;
          }

          if (tour.authorId !== author_id) {
            errors.push(`Not authorized to update tour ${update.tour_id}`);
            continue;
          }

          if (!['draft', 'published', 'archived'].includes(update.status)) {
            errors.push(`Invalid status '${update.status}' for tour ${update.tour_id}`);
            continue;
          }

          // Update status
          const oldStatus = tour.status;
          tour.status = update.status;

          // Set timestamps based on status change
          if (update.status === 'published' && oldStatus === 'draft') {
            tour.publishedAt = new Date();
          } else if (update.status === 'archived' && oldStatus !== 'archived') {
            tour.archivedAt = new Date();
          }

          await tour.save();
          updatedCount++;
        } catch (error) {
          errors.push(`Error updating tour ${update.tour_id}: ${error instanceof Error ? error.message : String(error)}`);
        }
      }

      callback(null, {
        success: true,
        message: `Updated ${updatedCount} tours${errors.length > 0 ? '. Errors: ' + errors.join('; ') : ''}`,
        updated_count: updatedCount
      });
    } catch (error) {
      console.error('gRPC BatchUpdateStatus error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  },

  getTours: async (call: any, callback: any) => {
    try {
      console.log('gRPC GetTours request received:', call.request);
      const { status, author_id, difficulty, limit, offset } = call.request;
      
      const filter: any = {};
      if (status) filter.status = status;
      else filter.status = 'published'; // Default to published
      
      if (author_id) filter.authorId = author_id;
      if (difficulty) filter.difficulty = difficulty;

      let query = Tour.find(filter).sort({ createdAt: -1 });
      
      if (limit && limit > 0) {
        query = query.limit(limit);
      }
      if (offset && offset > 0) {
        query = query.skip(offset);
      }

      const tours = await query.exec();
      const totalCount = await Tour.countDocuments(filter);

      // Apply visibility restrictions for public tours
      const limitedTours = tours.map(tour => {
        const tourData = tourToProto(tour);
        // For public access, show only first key point
        if (tour.status === 'published') {
          tourData.key_points = tourData.key_points.slice(0, 1);
        }
        return tourData;
      });

      callback(null, {
        tours: limitedTours,
        total_count: totalCount
      });
    } catch (error) {
      console.error('gRPC GetTours error:', error);
      callback({
        code: grpc.status.INTERNAL,
        message: 'Internal server error'
      });
    }
  }
};

export function startTourGrpcServer(port: number = 50052) {
  const server = new grpc.Server();
  
  server.addService(tourProto.TourService.service, tourService);
  
  server.bindAsync(`0.0.0.0:${port}`, grpc.ServerCredentials.createInsecure(), (error, port) => {
    if (error) {
      console.error('Failed to start Tour gRPC server:', error);
      return;
    }
    
    console.log(`🚀 Tour gRPC server running on port ${port}`);
    server.start();
  });
  
  return server;
}