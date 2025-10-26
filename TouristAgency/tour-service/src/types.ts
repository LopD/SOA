import { ITransportTime, TransportType } from './models';

export interface CreateTourRequest {
  name: string;
  description: string;
  difficulty: 'easy' | 'medium' | 'hard';
  tags: string[];
  price?: number;
  transportTimes?: ITransportTime[];
}

export interface UpdateTourRequest {
  name?: string;
  description?: string;
  difficulty?: 'easy' | 'medium' | 'hard';
  tags?: string[];
  status?: 'draft' | 'published' | 'archived';
  price?: number;
  transportTimes?: ITransportTime[];
}

export interface CreateKeyPointRequest {
  name: string;
  description: string;
  latitude: number;
  longitude: number;
  order: number;
}

export interface UpdateKeyPointRequest {
  name?: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  order?: number;
}

export interface CreateReviewRequest {
  rating: number;
  comment: string;
  visitDate: string; // ISO date string
}

export interface UpdatePositionRequest {
  latitude: number;
  longitude: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        username: string;
        email: string;
        role: string;
      }
    }
  }
}