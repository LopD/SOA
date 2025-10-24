export interface User {
  id: number;
  username: string;
  email: string;
  password: string;
  role: UserRole;
  status: UserStatus;
  created_at: Date;
  blocked_at?: Date;
  blocked_by?: number;
}

export type UserRole = 'guide' | 'tourist' | 'administrator';
export type UserStatus = 'active' | 'blocked';

export interface UserRegistration {
  username: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UserLogin {
  username: string;
  password: string;
}

export interface UserResponse {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Date;
  blockedAt?: Date;
  blockedBy?: number;
}

export interface AuthResponse {
  message: string;
  user: UserResponse;
  token: string;
}

export interface JwtPayload {
  userId: number;
  role: UserRole;
}