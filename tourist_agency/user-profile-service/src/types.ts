export interface UserProfile {
  id: number;
  user_id: number;
  first_name?: string;
  last_name?: string;
  profile_image?: string;
  biography?: string;
  motto?: string;
  created_at: Date;
  updated_at: Date;
}

export interface CreateProfileRequest {
  firstName?: string;
  lastName?: string;
  biography?: string;
  motto?: string;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  biography?: string;
  motto?: string;
}

export interface ProfileResponse {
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

export interface AuthUser {
  userId: number;
  role: string;
}