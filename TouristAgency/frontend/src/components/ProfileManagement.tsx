import React, { useState, useEffect, ChangeEvent, FormEvent } from 'react';
import axios, { AxiosError } from 'axios';
import { UserProfile, ProfileFormData } from '../types';
import './ProfileManagement.css';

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
      <div className="profile-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading your profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div className="profile-header">
        <div className="header-content">
          <h1 className="page-title">
            <span className="title-icon">👤</span>
            Profile Management
          </h1>
          <p className="page-subtitle">Customize your personal information and appearance</p>
        </div>
      </div>

      {error && (
        <div className="notification notification-error">
          <span className="notification-icon">⚠️</span>
          <span className="notification-text">{error}</span>
        </div>
      )}
      
      {message && (
        <div className="notification notification-success">
          <span className="notification-icon">✓</span>
          <span className="notification-text">{message}</span>
        </div>
      )}

      <div className="profile-grid">
        {/* Left Column - Profile Image */}
        <div className="profile-card image-card">
          <div className="card-header">
            <h2 className="card-title">
              <span className="card-icon">📸</span>
              Profile Picture
            </h2>
          </div>
          
          <div className="card-body">
            <div className="image-display-area">
              {profile?.profileImage ? (
                <div className="profile-avatar-large">
                  <img 
                    src={`${PROFILE_API_URL}${profile.profileImage}`} 
                    alt="Profile" 
                    className="avatar-image"
                  />
                  <div className="avatar-overlay">
                    <span className="overlay-text">Change Photo</span>
                  </div>
                </div>
              ) : (
                <div className="profile-avatar-large empty-avatar">
                  <span className="empty-icon">👤</span>
                  <p className="empty-text">No profile picture</p>
                </div>
              )}
            </div>

            <div className="upload-section">
              <label htmlFor="profileImage" className="file-input-label">
                <span className="label-icon">📁</span>
                <span className="label-text">
                  {imageFile ? imageFile.name : 'Choose an image'}
                </span>
              </label>
              <input
                type="file"
                id="profileImage"
                className="file-input-hidden"
                accept="image/*"
                onChange={handleImageChange}
              />
              
              <button
                type="button"
                className={`upload-btn ${!imageFile || uploadingImage ? 'disabled' : ''}`}
                onClick={handleImageUpload}
                disabled={!imageFile || uploadingImage}
              >
                {uploadingImage ? (
                  <>
                    <span className="btn-spinner"></span>
                    Uploading...
                  </>
                ) : (
                  <>
                    <span className="btn-icon">⬆️</span>
                    Upload Image
                  </>
                )}
              </button>
            </div>

            {profile && (
              <div className="profile-meta">
                <div className="meta-item">
                  <span className="meta-label">Member since</span>
                  <span className="meta-value">
                    {new Date(profile.createdAt).toLocaleDateString('en-US', { 
                      year: 'numeric', 
                      month: 'long', 
                      day: 'numeric' 
                    })}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Last updated</span>
                  <span className="meta-value">
                    {new Date(profile.updatedAt).toLocaleString('en-US', { 
                      month: 'short', 
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column - Profile Form */}
        <div className="profile-card info-card">
          <div className="card-header">
            <h2 className="card-title">
              <span className="card-icon">✏️</span>
              Personal Information
            </h2>
          </div>
          
          <div className="card-body">
            <form onSubmit={handleSubmit} className="profile-form">
              <div className="form-row">
                <div className="form-field">
                  <label htmlFor="firstName" className="field-label">
                    First Name
                  </label>
                  <input
                    type="text"
                    id="firstName"
                    name="firstName"
                    className="field-input"
                    placeholder="John"
                    value={formData.firstName}
                    onChange={handleInputChange}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="lastName" className="field-label">
                    Last Name
                  </label>
                  <input
                    type="text"
                    id="lastName"
                    name="lastName"
                    className="field-input"
                    placeholder="Doe"
                    value={formData.lastName}
                    onChange={handleInputChange}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="motto" className="field-label">
                  <span>Personal Motto</span>
                  <span className="label-hint">✨ Your favorite quote or life philosophy</span>
                </label>
                <input
                  type="text"
                  id="motto"
                  name="motto"
                  className="field-input"
                  placeholder="Live, laugh, travel"
                  value={formData.motto}
                  onChange={handleInputChange}
                />
              </div>

              <div className="form-field">
                <label htmlFor="biography" className="field-label">
                  <span>Biography</span>
                  <span className="label-hint">📝 Tell us about yourself</span>
                </label>
                <textarea
                  id="biography"
                  name="biography"
                  className="field-textarea"
                  placeholder="Share your story, interests, travel experiences..."
                  value={formData.biography}
                  onChange={handleInputChange}
                  rows={6}
                />
                <div className="character-count">
                  {formData.biography.length} characters
                </div>
              </div>

              <button
                type="submit"
                className={`save-btn ${saving ? 'saving' : ''}`}
                disabled={saving}
              >
                {saving ? (
                  <>
                    <span className="btn-spinner"></span>
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <span className="btn-icon">💾</span>
                    Save Profile
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfileManagement;