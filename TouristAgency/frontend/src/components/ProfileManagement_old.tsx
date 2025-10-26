import React, { useState, useEffect, ChangeEvent, FormEvent } from 'react';
import axios, { AxiosError } from 'axios';
import { UserProfile, ProfileFormData } from '../types';

const PROFILE_API_URL = 'http://localhost:8080/api/profile';

interface ErrorResponse {
  error: string;
}

interface ProfileResponse {
  profile: UserProfile;
  message?: string;
}

interface ProfileManagementProps {
  token: string;
}

const ProfileManagement: React.FC<ProfileManagementProps> = ({ token }) => {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [formData, setFormData] = useState<ProfileFormData>({
    firstName: '',
    lastName: '',
    biography: '',
    motto: ''
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [uploadingImage, setUploadingImage] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);

  useEffect(() => {
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchProfile = async (): Promise<void> => {
    try {
      setLoading(true);
      const response = await axios.get<ProfileResponse>(`${PROFILE_API_URL}/profile`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const profileData = response.data.profile;
      setProfile(profileData);
      setFormData({
        firstName: profileData.firstName || '',
        lastName: profileData.lastName || '',
        biography: profileData.biography || '',
        motto: profileData.motto || ''
      });
      setError('');
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      if (axiosError.response?.status === 404) {
        // Profile doesn't exist yet, that's ok
        setProfile(null);
        setError('');
      } else {
        setError(axiosError.response?.data?.error || 'Error loading profile');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>): void => {
    if (e.target.files && e.target.files[0]) {
      setImageFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    try {
      setSaving(true);
      setMessage('');
      setError('');

      const response = await axios.post<ProfileResponse>(`${PROFILE_API_URL}/profile`, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setProfile(response.data.profile);
      setMessage(response.data.message || 'Profile saved successfully');
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error saving profile');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (): Promise<void> => {
    if (!imageFile) {
      setError('Please select an image');
      return;
    }

    try {
      setUploadingImage(true);
      setMessage('');
      setError('');

      const formDataImage = new FormData();
      formDataImage.append('profileImage', imageFile);

      const response = await axios.post<ProfileResponse>(`${PROFILE_API_URL}/profile/image`, formDataImage, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      setProfile(response.data.profile);
      setMessage(response.data.message || 'Profile image uploaded successfully');
      setImageFile(null);
      
      // Reset file input
      const fileInput = document.getElementById('profileImage') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error uploading image');
    } finally {
      setUploadingImage(false);
    }
  };

  if (loading) {
    return (
      <div className="profile-management">
        <div className="loading">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="profile-management">
      <h2>Profile Management</h2>
      
      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="profile-content">
        <div className="profile-image-section">
          <h3>Profile Image</h3>
          <div className="current-image">
            {profile?.profileImage ? (
              <img 
                src={`${PROFILE_API_URL}${profile.profileImage}`} 
                alt="Profile" 
                className="profile-image-preview"
              />
            ) : (
              <div className="no-image">No profile image</div>
            )}
          </div>
          
          <div className="image-upload">
            <div className="form-group">
              <label htmlFor="profileImage">Select new image:</label>
              <input
                type="file"
                id="profileImage"
                accept="image/*"
                onChange={handleImageChange}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleImageUpload}
              disabled={!imageFile || uploadingImage}
            >
              {uploadingImage ? 'Uploading...' : 'Upload Image'}
            </button>
          </div>
        </div>

        <div className="profile-form-section">
          <h3>Personal Information</h3>
          <form onSubmit={handleSubmit} className="profile-form">
            <div className="form-group">
              <label htmlFor="firstName">First Name:</label>
              <input
                type="text"
                id="firstName"
                name="firstName"
                value={formData.firstName}
                onChange={handleInputChange}
                placeholder="Enter first name"
              />
            </div>

            <div className="form-group">
              <label htmlFor="lastName">Last Name:</label>
              <input
                type="text"
                id="lastName"
                name="lastName"
                value={formData.lastName}
                onChange={handleInputChange}
                placeholder="Enter last name"
              />
            </div>

            <div className="form-group">
              <label htmlFor="motto">Motto/Quote:</label>
              <input
                type="text"
                id="motto"
                name="motto"
                value={formData.motto}
                onChange={handleInputChange}
                placeholder="Enter your motto or favorite quote"
              />
            </div>

            <div className="form-group">
              <label htmlFor="biography">Biography:</label>
              <textarea
                id="biography"
                name="biography"
                value={formData.biography}
                onChange={handleInputChange}
                placeholder="Describe yourself..."
                rows={5}
              />
            </div>

            <button
              type="submit"
              className="btn"
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </div>
      </div>

      {profile && (
        <div className="profile-info">
          <h3>Profile Information</h3>
          <p><strong>Created:</strong> {new Date(profile.createdAt).toLocaleString('en-US')}</p>
          <p><strong>Last Updated:</strong> {new Date(profile.updatedAt).toLocaleString('en-US')}</p>
        </div>
      )}
    </div>
  );
};

export default ProfileManagement;