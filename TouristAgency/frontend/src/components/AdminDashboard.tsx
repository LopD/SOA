// AdminDashboard.tsx
import React, { useState, useEffect } from "react";
import axios, { AxiosError } from "axios";
import styles from "./AdminDashboard.module.css";
import { User, AdminUsersResponse } from "../types";

const API_URL = "http://localhost:8080/api/auth";

interface ErrorResponse {
  error: string;
}

interface AdminDashboardProps {
  token: string;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({ token }) => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  useEffect(() => {
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get<AdminUsersResponse>(
        `${API_URL}/admin/users`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUsers(response.data.users);
      setError("");
    } catch (err) {
      const axiosError = err as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || "Error loading users");
    } finally {
      setLoading(false);
    }
  };

  const blockUser = async (userId: number) => {
    try {
      setActionLoading(userId);
      await axios.post(
        `${API_URL}/admin/users/${userId}/block`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchUsers();
    } catch (err) {
      const axiosError = err as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || "Error blocking user");
    } finally {
      setActionLoading(null);
    }
  };

  const unblockUser = async (userId: number) => {
    try {
      setActionLoading(userId);
      await axios.post(
        `${API_URL}/admin/users/${userId}/unblock`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      await fetchUsers();
    } catch (err) {
      const axiosError = err as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || "Error unblocking user");
    } finally {
      setActionLoading(null);
    }
  };

  const formatDate = (dateString?: Date): string => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleString("en-US");
  };

  const getRoleBadgeClass = (role: string): string => {
    switch (role) {
      case "administrator":
        return styles.adminBadge;
      case "vodič":
        return styles.guideBadge;
      case "turista":
        return styles.touristBadge;
      default:
        return styles.defaultBadge;
    }
  };

  const getStatusBadgeClass = (status: string): string =>
    status === "active" ? styles.statusActive : styles.statusBlocked;

  return (
    <div className={styles.wrapper}>
      <header className={styles.header}>
        <h1 className={styles.title}>Admin Dashboard</h1>
        <button
          className={styles.refreshBtn}
          onClick={fetchUsers}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && (
        <div className={styles.errorRow}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {loading ? (
        <div className={styles.loadingCenter}>Loading users...</div>
      ) : users.length === 0 ? (
        <div className={styles.emptyState}>No users found</div>
      ) : (
        <div className={styles.userList}>
          {users.map((user) => (
            <div
              key={user.id}
              className={`${styles.userCard} ${
                user.status !== "active" ? styles.blockedCard : ""
              }`}
            >
              <div className={styles.userHeader}>
                <div className={styles.avatar}>
                  {user.username?.charAt(0).toUpperCase() ?? "U"}
                </div>
                <div>
                  <h2 className={styles.username}>{user.username}</h2>
                  <p className={styles.email}>{user.email}</p>
                </div>
              </div>

              <div className={styles.userDetails}>
                <div>
                  <span className={`${styles.badge} ${getRoleBadgeClass(user.role)}`}>
                    {user.role}
                  </span>
                  <span
                    className={`${styles.badge} ${getStatusBadgeClass(user.status)}`}
                  >
                    {user.status === "active" ? "Active" : "Blocked"}
                  </span>
                </div>
                <p className={styles.date}>
                  Created: {formatDate(user.createdAt)}
                </p>
                <p className={styles.date}>
                  Blocked: {formatDate(user.blockedAt)}
                </p>
                <p className={styles.date}>
                  Blocked by: {user.blockedByUsername || "N/A"}
                </p>
              </div>

              <div className={styles.actions}>
                {user.status === "active" ? (
                  <button
                    className={styles.blockBtn}
                    onClick={() => blockUser(user.id)}
                    disabled={actionLoading === user.id}
                  >
                    {actionLoading === user.id ? "Blocking..." : "Block"}
                  </button>
                ) : (
                  <button
                    className={styles.unblockBtn}
                    onClick={() => unblockUser(user.id)}
                    disabled={actionLoading === user.id}
                  >
                    {actionLoading === user.id ? "Unblocking..." : "Unblock"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
