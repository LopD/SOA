export interface User {
  id: number;
  username: string;
  role: string;
  followedAt?: string;
  mutualFriends?: number;
}

export interface FollowStats {
  followingCount: number;
  followersCount: number;
}

export interface FollowRequest {
  followeeId: number;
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