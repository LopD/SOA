import React, { useState, useEffect } from 'react';
import axios, { AxiosError } from 'axios';
import './FollowManagement.css';

interface User {
  id: number;
  username: string;
  role: string;
  followedAt?: string;
  mutualFriends?: number;
}

interface FollowStats {
  followingCount: number;
  followersCount: number;
}

interface FollowManagementProps {
  token: string;
}

interface ErrorResponse {
  error: string;
}

const FOLLOWER_API_URL = 'http://localhost:3004/api';
const AUTH_API_URL = 'http://localhost:8080/api/auth';

const FollowManagement: React.FC<FollowManagementProps> = ({ token }) => {
  const [following, setFollowing] = useState<User[]>([]);
  const [followers, setFollowers] = useState<User[]>([]);
  const [suggestions, setSuggestions] = useState<User[]>([]);
  const [stats, setStats] = useState<FollowStats>({ followingCount: 0, followersCount: 0 });
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<'following' | 'followers' | 'suggestions' | 'all'>('following');
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchData = async () => {
    setLoading(true);
    await Promise.all([
      fetchFollowing(),
      fetchFollowers(), 
      fetchSuggestions(),
      fetchStats(),
      fetchAllUsers()
    ]);
    setLoading(false);
  };

  const fetchFollowing = async () => {
    try {
      const response = await axios.get(`${FOLLOWER_API_URL}/following`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFollowing(response.data.following || []);
    } catch (error) {
      console.error('Error fetching following:', error);
      setFollowing([]);
    }
  };

  const fetchFollowers = async () => {
    try {
      const response = await axios.get(`${FOLLOWER_API_URL}/followers`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setFollowers(response.data.followers || []);
    } catch (error) {
      console.error('Error fetching followers:', error);
      setFollowers([]);
    }
  };

  const fetchSuggestions = async () => {
    try {
      const response = await axios.get(`${FOLLOWER_API_URL}/suggestions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSuggestions(response.data.suggestions || []);
    } catch (error) {
      console.error('Error fetching suggestions:', error);
      setSuggestions([]);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axios.get(`${FOLLOWER_API_URL}/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const response = await axios.get(`${AUTH_API_URL}/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAllUsers(response.data.users || []);
    } catch (error) {
      console.error('Error fetching all users:', error);
    }
  };

  const handleFollow = async (userId: number) => {
    try {
      console.log('Following user:', userId);
      const response = await axios.post(`${FOLLOWER_API_URL}/follow`, 
        { followeeId: userId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      console.log('Follow response:', response.data);
      
      setMessage('Successfully followed user!');
      setTimeout(() => setMessage(''), 3000);
      fetchData();
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      console.error('Follow error:', error);
      setError(axiosError.response?.data?.error || 'Error following user');
      setTimeout(() => setError(''), 3000);
    }
  };

  const handleUnfollow = async (userId: number) => {
    try {
      await axios.post(`${FOLLOWER_API_URL}/unfollow`, 
        { followeeId: userId },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      setMessage('Successfully unfollowed user!');
      setTimeout(() => setMessage(''), 3000);
      fetchData();
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error unfollowing user');
      setTimeout(() => setError(''), 3000);
    }
  };

  const getCurrentUserId = (): number => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.id;
    } catch {
      return 0;
    }
  };

  const isFollowingUser = (userId: number): boolean => {
    return following.some(user => user.id === userId);
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const renderUserCard = (user: User, showFollowButton: boolean = true, isFollowing: boolean = false) => (
    <div key={user.id} className="follow-user-card">
      <div className="user-avatar">
        {user.username.charAt(0).toUpperCase()}
      </div>
      
      <div className="user-details">
        <div className="user-header">
          <h4 className="user-name">{user.username}</h4>
          <span className={`user-role-badge role-${user.role}`}>{user.role}</span>
        </div>
        
        <div className="user-meta">
          {user.followedAt && (
            <span className="meta-info">
              <span className="meta-icon">📅</span>
              Followed {formatDate(user.followedAt)}
            </span>
          )}
          {user.mutualFriends && user.mutualFriends > 0 && (
            <span className="meta-info mutual">
              <span className="meta-icon">👥</span>
              {user.mutualFriends} mutual connection{user.mutualFriends !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
      
      {showFollowButton && user.id !== getCurrentUserId() && (
        <div className="user-action">
          {isFollowing ? (
            <button 
              className="action-btn unfollow-btn"
              onClick={() => handleUnfollow(user.id)}
            >
              <span className="btn-icon">✓</span>
              Following
            </button>
          ) : (
            <button 
              className="action-btn follow-btn"
              onClick={() => handleFollow(user.id)}
            >
              <span className="btn-icon">+</span>
              Follow
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="follow-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading connections...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="follow-container">
      <div className="follow-hero">
        <div className="hero-content">
          <h1 className="hero-title">
            <span className="hero-icon">👥</span>
            Connections
          </h1>
          <p className="hero-subtitle">Manage your network and discover new people</p>
        </div>
        
        <div className="stats-cards">
          <div className="stat-card following-stat">
            <div className="stat-icon-wrapper">
              <span className="stat-icon">👤</span>
            </div>
            <div className="stat-content">
              <span className="stat-number">{stats.followingCount}</span>
              <span className="stat-label">Following</span>
            </div>
          </div>
          
          <div className="stat-card followers-stat">
            <div className="stat-icon-wrapper">
              <span className="stat-icon">👥</span>
            </div>
            <div className="stat-content">
              <span className="stat-number">{stats.followersCount}</span>
              <span className="stat-label">Followers</span>
            </div>
          </div>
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

      <div className="tabs-container">
        <div className="tabs-nav">
          <button 
            className={`tab-button ${activeTab === 'following' ? 'active' : ''}`}
            onClick={() => setActiveTab('following')}
          >
            <span className="tab-icon">👤</span>
            <span className="tab-text">Following</span>
            <span className="tab-count">{following.length}</span>
          </button>
          
          <button 
            className={`tab-button ${activeTab === 'followers' ? 'active' : ''}`}
            onClick={() => setActiveTab('followers')}
          >
            <span className="tab-icon">👥</span>
            <span className="tab-text">Followers</span>
            <span className="tab-count">{followers.length}</span>
          </button>
          
          <button 
            className={`tab-button ${activeTab === 'suggestions' ? 'active' : ''}`}
            onClick={() => setActiveTab('suggestions')}
          >
            <span className="tab-icon">✨</span>
            <span className="tab-text">Suggestions</span>
            <span className="tab-count">{suggestions.length}</span>
          </button>
          
          <button 
            className={`tab-button ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            <span className="tab-icon">🌐</span>
            <span className="tab-text">All Users</span>
            <span className="tab-count">{allUsers.length}</span>
          </button>
        </div>
      </div>

      <div className="tab-content">
        {activeTab === 'following' && (
          <div className="users-grid">
            {following.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">👤</div>
                <h3 className="empty-title">No Following Yet</h3>
                <p className="empty-text">Start following people to build your network!</p>
                <button 
                  className="empty-cta"
                  onClick={() => setActiveTab('suggestions')}
                >
                  Discover People
                </button>
              </div>
            ) : (
              following.map(user => renderUserCard(user, true, true))
            )}
          </div>
        )}

        {activeTab === 'followers' && (
          <div className="users-grid">
            {followers.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">👥</div>
                <h3 className="empty-title">No Followers Yet</h3>
                <p className="empty-text">Share interesting content to attract followers!</p>
              </div>
            ) : (
              followers.map(user => renderUserCard(user, true, isFollowingUser(user.id)))
            )}
          </div>
        )}

        {activeTab === 'suggestions' && (
          <div className="users-grid">
            {suggestions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">✨</div>
                <h3 className="empty-title">No Suggestions</h3>
                <p className="empty-text">Follow more users to get personalized recommendations!</p>
                <button 
                  className="empty-cta"
                  onClick={() => setActiveTab('all')}
                >
                  Browse All Users
                </button>
              </div>
            ) : (
              suggestions.map(user => renderUserCard(user, true, false))
            )}
          </div>
        )}

        {activeTab === 'all' && (
          <div className="users-grid">
            {allUsers
              .filter(user => user.id !== getCurrentUserId())
              .map(user => renderUserCard(user, true, isFollowingUser(user.id)))
            }
          </div>
        )}
      </div>
    </div>
  );
};

export default FollowManagement;