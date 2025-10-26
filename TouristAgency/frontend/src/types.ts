export interface User {
  id: number;
  username: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt?: Date;
  blockedAt?: Date;
  blockedByUsername?: string;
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

export interface AuthResponse {
  message: string;
  user: User;
  token: string;
}

export interface VerifyResponse {
  user: User;
}

export interface FormData {
  username: string;
  email: string;
  password: string;
  role: UserRole;
}

export interface UserProfile {
  id: number;
  userId: number;
  firstName?: string;
  lastName?: string;
  profileImage?: string;
  biography?: string;
  motto?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProfileFormData {
  firstName: string;
  lastName: string;
  biography: string;
  motto: string;
}

export interface AdminUsersResponse {
  users: User[];
}