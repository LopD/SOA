import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';

// Load the protobuf
const PROTO_PATH = path.join(__dirname, '../../src/protos/tour.proto');
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const tourProto = grpc.loadPackageDefinition(packageDefinition).tour as any;

class TourGrpcClient {
  private client: any;

  constructor() {
    const TOUR_GRPC_URL = process.env.TOUR_GRPC_URL || 'localhost:50052';
    this.client = new tourProto.TourService(
      TOUR_GRPC_URL,
      grpc.credentials.createInsecure()
    );
  }

  async createTour(tourData: {
    name: string;
    description: string;
    difficulty: string;
    tags: string[];
    price?: number;
    transport_times?: Array<{type: string, minutes: number}>;
    author_id: number;
    author_name: string;
  }): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC CreateTour request to tour service:', tourData);
      
      this.client.createTour(tourData, (error: any, response: any) => {
        if (error) {
          console.error('gRPC CreateTour error:', error);
          reject(error);
        } else {
          console.log('gRPC CreateTour response:', { success: response.success });
          resolve(response);
        }
      });
    });
  }

  async getTour(tourId: string, userId?: number): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC GetTour request to tour service:', { tourId, userId });
      
      this.client.getTour(
        { tour_id: tourId, user_id: userId },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC GetTour error:', error);
            reject(error);
          } else {
            console.log('gRPC GetTour response:', { success: response.success });
            resolve(response);
          }
        }
      );
    });
  }

  async updateTour(updateData: {
    tour_id: string;
    name?: string;
    description?: string;
    difficulty?: string;
    tags?: string[];
    price?: number;
    transport_times?: Array<{type: string, minutes: number}>;
    author_id: number;
  }): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC UpdateTour request to tour service:', updateData);
      
      this.client.updateTour(updateData, (error: any, response: any) => {
        if (error) {
          console.error('gRPC UpdateTour error:', error);
          reject(error);
        } else {
          console.log('gRPC UpdateTour response:', { success: response.success });
          resolve(response);
        }
      });
    });
  }

  async publishTour(tourId: string, authorId: number): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC PublishTour request to tour service:', { tourId, authorId });
      
      this.client.publishTour(
        { tour_id: tourId, author_id: authorId },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC PublishTour error:', error);
            reject(error);
          } else {
            console.log('gRPC PublishTour response:', { success: response.success });
            resolve(response);
          }
        }
      );
    });
  }

  async archiveTour(tourId: string, authorId: number): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC ArchiveTour request to tour service:', { tourId, authorId });
      
      this.client.archiveTour(
        { tour_id: tourId, author_id: authorId },
        (error: any, response: any) => {
          if (error) {
            console.error('gRPC ArchiveTour error:', error);
            reject(error);
          } else {
            console.log('gRPC ArchiveTour response:', { success: response.success });
            resolve(response);
          }
        }
      );
    });
  }

  async batchUpdateStatus(batchData: {
    updates: Array<{tour_id: string, status: string}>;
    author_id: number;
  }): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC BatchUpdateStatus request to tour service:', batchData);
      
      this.client.batchUpdateStatus(batchData, (error: any, response: any) => {
        if (error) {
          console.error('gRPC BatchUpdateStatus error:', error);
          reject(error);
        } else {
          console.log('gRPC BatchUpdateStatus response:', { success: response.success });
          resolve(response);
        }
      });
    });
  }

  async getTours(filters?: {
    status?: string;
    author_id?: number;
    difficulty?: string;
    limit?: number;
    offset?: number;
  }): Promise<any> {
    return new Promise((resolve, reject) => {
      console.log('gRPC GetTours request to tour service:', filters);
      
      this.client.getTours(filters || {}, (error: any, response: any) => {
        if (error) {
          console.error('gRPC GetTours error:', error);
          reject(error);
        } else {
          console.log('gRPC GetTours response:', { count: response.tours?.length || 0 });
          resolve(response);
        }
      });
    });
  }
}

export const tourGrpcClient = new TourGrpcClient();