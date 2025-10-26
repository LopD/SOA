// AdminDashboard.tsx
import React, { useState, useEffect } from 'react';
import axios, { AxiosError } from 'axios';
import styles from './AdminDashboard.module.css';
import { User, AdminUsersResponse } from '../types';

const API_URL = 'http://localhost:8080/api/auth';

interface ErrorResponse {
  error: string;
}

interface AdminDashboardProps {
  token: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ token }) => {
  // --- state (unchanged logic) ---
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- API calls (kept exactly same semantics) ---
  const fetchUsers = async (): Promise<void> => {
    try {
      setLoading(true);
      const response = await axios.get<AdminUsersResponse>(`${API_URL}/admin/users`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(response.data.users);
      setError('');
    } catch (err) {
      const axiosError = err as AxiosError<ErrorResponse>;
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
      await fetchUsers();
    } catch (err) {
      const axiosError = err as AxiosError<ErrorResponse>;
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
      await fetchUsers();
    } catch (err) {
      const axiosError = err as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error unblocking user');
    } finally {
      setActionLoading(null);
    }
  };

  // --- helpers (same behavior) ---
  const formatDate = (dateString?: Date): string => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US');
  };

  const getRoleBadgeClass = (role: string): string => {
    switch (role) {
      case 'administrator': return styles.adminBadge;
      case 'vodič': return styles.guideBadge;
      case 'turista': return styles.touristBadge;
      default: return styles.defaultBadge;
    }
  };

  const getStatusBadgeClass = (status: string): string => {
    return status === 'active' ? styles.statusActive : styles.statusBlocked;
  };

  // --- UI ---
  return (
    <div className={styles.wrapper}>
      <header className={styles.header}>
        <h1 className={styles.title}>Admin Dashboard</h1>
        <button
          className={styles.refreshBtn}
          onClick={fetchUsers}
          disabled={loading}
          aria-label="Refresh users"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {error && <div className={styles.errorRow}><strong>Error:</strong> {error}</div>}

      <main className={styles.grid}>
        <aside className={styles.sidebar}>
          <div className={styles.statsCard}>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Total</div>
              <div className={styles.statValue}>{users.length}</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Active</div>
              <div className={styles.statValue}>{users.filter(u => u.status === 'active').length}</div>
            </div>
            <div className={styles.stat}>
              <div className={styles.statLabel}>Blocked</div>
              <div className={styles.statValue}>{users.filter(u => u.status === 'blocked').length}</div>
            </div>
          </div>

          <div className={styles.helpCard}>
            <div className={styles.helpTitle}>Quick Actions</div>
            <button
              className={styles.compactBtn}
              onClick={() => { /* kept for UI only; logic unchanged */ fetchUsers(); }}
            >
              Reload list
            </button>
          </div>
        </aside>

        <section className={styles.content}>
          {loading ? (
            <div className={styles.loadingCenter}>Loading users...</div>
          ) : users.length === 0 ? (
            <div className={styles.emptyState}>No users to display</div>
          ) : (
            <div className={styles.tableCard}>
              <table className={styles.usersTable}>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>User</th>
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
                    <tr key={user.id} className={user.status !== 'active' ? styles.rowBlocked : ''}>
                      <td className={styles.centerCell}>{user.id}</td>

                      <td>
                        <div className={styles.userCell}>
                          <div className={styles.avatar}>
                            {user.username?.charAt(0).toUpperCase() ?? 'U'}
                          </div>
                          <div>
                            <div className={styles.username}>{user.username}</div>
                            <div className={styles.smallText}>ID: {user.id}</div>
                          </div>
                        </div>
                      </td>

                      <td className={styles.smallText}>{user.email}</td>

                      <td>
                        <span className={`${styles.roleBadge} ${getRoleBadgeClass(user.role)}`}>
                          {user.role}
                        </span>
                      </td>

                      <td>
                        <span className={`${styles.statusBadge} ${getStatusBadgeClass(user.status)}`}>
                          {user.status === 'active' ? 'Active' : 'Blocked'}
                        </span>
                      </td>

                      <td className={styles.smallText}>{formatDate(user.createdAt)}</td>
                      <td className={styles.smallText}>{formatDate(user.blockedAt)}</td>
                      <td className={styles.smallText}>{user.blockedByUsername || 'N/A'}</td>

                      <td>
                        <div className={styles.actionsWrap}>
                          {user.status === 'active' ? (
                            <button
                              className={styles.blockBtn}
                              onClick={() => blockUser(user.id)}
                              disabled={actionLoading === user.id}
                            >
                              {actionLoading === user.id ? 'Blocking...' : 'Block'}
                            </button>
                          ) : (
                            <button
                              className={styles.unblockBtn}
                              onClick={() => unblockUser(user.id)}
                              disabled={actionLoading === user.id}
                            >
                              {actionLoading === user.id ? 'Unblocking...' : 'Unblock'}
                            </button>
                          )}

                          {user.role === 'administrator' && (
                            <div className={styles.adminNote}>Admin</div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AdminDashboard;
