import React, { useState, useEffect } from 'react';
import axios, { AxiosError } from 'axios';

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
      fetchData(); // Refresh all data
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
      fetchData(); // Refresh all data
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
    return new Date(dateString).toLocaleDateString('sr-RS');
  };

  const renderUserCard = (user: User, showFollowButton: boolean = true, isFollowing: boolean = false) => (
    <div key={user.id} className="user-card">
      <div className="user-info">
        <h4>{user.username}</h4>
        <span className={`role-badge ${user.role}`}>{user.role}</span>
        {user.followedAt && (
          <p className="follow-date">Followed: {formatDate(user.followedAt)}</p>
        )}
        {user.mutualFriends && user.mutualFriends > 0 && (
          <p className="mutual-friends">{user.mutualFriends} mutual connections</p>
        )}
      </div>
      
      {showFollowButton && user.id !== getCurrentUserId() && (
        <div className="user-actions">
          {isFollowing ? (
            <button 
              className="btn btn-sm btn-danger"
              onClick={() => handleUnfollow(user.id)}
            >
              Unfollow
            </button>
          ) : (
            <button 
              className="btn btn-sm btn-primary"
              onClick={() => handleFollow(user.id)}
            >
              Follow
            </button>
          )}
        </div>
      )}
    </div>
  );

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="follow-management">
      <div className="follow-header">
        <h2>Follow Management</h2>
        
        <div className="follow-stats">
          <div className="stat-item">
            <span className="stat-value">{stats.followingCount}</span>
            <span className="stat-label">Following</span>
          </div>
          <div className="stat-item">
            <span className="stat-value">{stats.followersCount}</span>
            <span className="stat-label">Followers</span>
          </div>
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="follow-tabs">
        <button 
          className={`tab-btn ${activeTab === 'following' ? 'active' : ''}`}
          onClick={() => setActiveTab('following')}
        >
          Following ({following.length})
        </button>
        <button 
          className={`tab-btn ${activeTab === 'followers' ? 'active' : ''}`}
          onClick={() => setActiveTab('followers')}
        >
          Followers ({followers.length})
        </button>
        <button 
          className={`tab-btn ${activeTab === 'suggestions' ? 'active' : ''}`}
          onClick={() => setActiveTab('suggestions')}
        >
          Suggestions ({suggestions.length})
        </button>
        <button 
          className={`tab-btn ${activeTab === 'all' ? 'active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          All Users
        </button>
      </div>

      <div className="follow-content">
        {activeTab === 'following' && (
          <div className="users-list">
            {following.length === 0 ? (
              <p className="no-data">You're not following anyone yet.</p>
            ) : (
              following.map(user => renderUserCard(user, true, true))
            )}
          </div>
        )}

        {activeTab === 'followers' && (
          <div className="users-list">
            {followers.length === 0 ? (
              <p className="no-data">No one is following you yet.</p>
            ) : (
              followers.map(user => renderUserCard(user, true, isFollowingUser(user.id)))
            )}
          </div>
        )}

        {activeTab === 'suggestions' && (
          <div className="users-list">
            {suggestions.length === 0 ? (
              <p className="no-data">No suggestions available. Follow more users to get better recommendations!</p>
            ) : (
              suggestions.map(user => renderUserCard(user, true, false))
            )}
          </div>
        )}

        {activeTab === 'all' && (
          <div className="users-list">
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