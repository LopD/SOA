import React, { useState, useEffect } from 'react';
import axios, { AxiosError } from 'axios';
import { User, AdminUsersResponse } from '../types';

const API_URL = 'http://localhost:8080/api/auth';

interface ErrorResponse {
  error: string;
}

interface AdminDashboardProps {
  token: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ token }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsers = async (): Promise<void> => {
    try {
      setLoading(true);
      const response = await axios.get<AdminUsersResponse>(`${API_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data.users);
      setError('');
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error loading users');
    } finally {
      setLoading(false);
    }
  };

  const blockUser = async (userId: number): Promise<void> => {
    try {
      setActionLoading(userId);
      await axios.post(`${API_URL}/admin/users/${userId}/block`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchUsers(); // Refresh the list
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error blocking user');
    } finally {
      setActionLoading(null);
    }
  };

  const unblockUser = async (userId: number): Promise<void> => {
    try {
      setActionLoading(userId);
      await axios.post(`${API_URL}/admin/users/${userId}/unblock`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await fetchUsers(); // Refresh the list
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error unblocking user');
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateString?: Date): string => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US');
  };

  const getRoleBadgeClass = (role: string): string => {
    switch (role) {
      case 'administrator': return 'admin-badge';
      case 'vodič': return 'guide-badge';
      case 'turista': return 'tourist-badge';
      default: return 'default-badge';
    }
  };

  const getStatusBadgeClass = (status: string): string => {
    return status === 'active' ? 'status-active' : 'status-blocked';
  };

  if (loading) {
    return (
      <div className="admin-dashboard">
        <div className="loading">Loading users...</div>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <h2>Admin Dashboard - User Management</h2>
      
      {error && <div className="error">{error}</div>}
      
      <div className="users-stats">
        <div className="stat-item">
          <span className="stat-label">Total Users:</span>
          <span className="stat-value">{users.length}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Active:</span>
          <span className="stat-value">{users.filter(u => u.status === 'active').length}</span>
        </div>
        <div className="stat-item">
          <span className="stat-label">Blocked:</span>
          <span className="stat-value">{users.filter(u => u.status === 'blocked').length}</span>
        </div>
      </div>

      <div className="users-table-container">
        <table className="users-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Created</th>
              <th>Blocked</th>
              <th>Blocked By</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id}>
                <td>{user.id}</td>
                <td>{user.username}</td>
                <td>{user.email}</td>
                <td>
                  <span className={`role-badge ${getRoleBadgeClass(user.role)}`}>
                    {user.role}
                  </span>
                </td>
                <td>
                  <span className={`status-badge ${getStatusBadgeClass(user.status)}`}>
                    {user.status === 'active' ? 'Active' : 'Blocked'}
                  </span>
                </td>
                <td>{formatDate(user.createdAt)}</td>
                <td>{formatDate(user.blockedAt)}</td>
                <td>{user.blockedByUsername || 'N/A'}</td>
                <td>
                  <div className="action-buttons">
                    {user.status === 'active' ? (
                      <button
                        className="btn btn-danger btn-small"
                        onClick={() => blockUser(user.id)}
                        disabled={actionLoading === user.id}
                      >
                        {actionLoading === user.id ? 'Blocking...' : 'Block'}
                      </button>
                    ) : (
                      <button
                        className="btn btn-success btn-small"
                        onClick={() => unblockUser(user.id)}
                        disabled={actionLoading === user.id}
                      >
                        {actionLoading === user.id ? 'Unblocking...' : 'Unblock'}
                      </button>
                    )}
                    {user.role === 'administrator' && (
                      <span className="admin-note">Admin Account</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {users.length === 0 && (
        <div className="no-users">No users to display</div>
      )}
    </div>
  );
};

export default AdminDashboard;