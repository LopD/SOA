import React, { useState, useEffect, ChangeEvent, FormEvent } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import { User, UserRole, FormData, AuthResponse, VerifyResponse } from './types';
import AdminDashboard from './components/AdminDashboard';
import ProfileManagement from './components/ProfileManagement';
import BlogManagement from './components/BlogManagement';
import BlogPost from './components/BlogPost';
import FollowManagement from './components/FollowManagement';
import TourCreator from './components/TourCreator';
import TourViewer from './components/TourViewer';
import PositionSimulator from './components/PositionSimulator';
import ShoppingCart from './components/ShoppingCart';
import TourExecution from './components/TourExecution';
import './App.css';

const API_URL = 'http://localhost:8080/api/auth';

interface ErrorResponse {
  error: string;
}

type ViewType = 'auth' | 'profile' | 'admin' | 'blog' | 'follow' | 'tours' | 'create-tour' | 'position' | 'cart' | 'execution';

function AppContent(): JSX.Element {
  const navigate = useNavigate();
  const location = useLocation();
  const [isLogin, setIsLogin] = useState<boolean>(true);
  const [user, setUser] = useState<User | null>(null);
  
  const getCurrentView = (): ViewType => {
    const path = location.pathname;
    if (path.startsWith('/blog')) return 'blog';
    if (path === '/profile') return 'profile';
    if (path === '/admin') return 'admin';
    if (path === '/follow') return 'follow';
    if (path === '/tours') return 'tours';
    if (path === '/create-tour') return 'create-tour';
    if (path === '/position') return 'position';
    if (path === '/cart') return 'cart';
    if (path === '/execution') return 'execution';
    return 'auth';
  };
  
  const [currentView, setCurrentView] = useState<ViewType>(getCurrentView());
  const [formData, setFormData] = useState<FormData>({
    username: '',
    email: '',
    password: '',
    role: 'tourist' as UserRole
  });
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      verifyToken(token);
    }
  }, []);

  useEffect(() => {
    setCurrentView(getCurrentView());
  }, [location.pathname]);

  const verifyToken = async (token: string): Promise<void> => {
    try {
      const response = await axios.get<VerifyResponse>(`${API_URL}/verify`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      localStorage.setItem('role', response.data.user.role);
      localStorage.setItem('userId', response.data.user.id.toString());
      setUser(response.data.user);
    } catch (error) {
      localStorage.removeItem('token');
      setError('Token expired');
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>): void => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setMessage('');
    setError('');

    try {
      const endpoint = isLogin ? '/login' : '/register';
      const data = isLogin 
        ? { username: formData.username, password: formData.password }
        : formData;

      const response = await axios.post<AuthResponse>(`${API_URL}${endpoint}`, data);
      
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('role', response.data.user.role);
      localStorage.setItem('userId', response.data.user.id.toString());
      setUser(response.data.user);
      setMessage(response.data.message);
      
      setFormData({
        username: '',
        email: '',
        password: '',
        role: 'tourist' as UserRole
      });
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'An error occurred');
    }
  };

  const handleLogout = (): void => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('userId');
    setUser(null);
    navigate('/');
    setMessage('');
    setError('');
  };

  if (user) {
    const token = localStorage.getItem('token')!;

    return (
      <div className="app-wrapper">
        <aside className="sidebar-nav">
          <div className="sidebar-header">
            <div className="logo-container">
              <div className="logo-icon">🌍</div>
              <h2 className="logo-text">SOA Tours</h2>
            </div>
            <div className="user-badge-container">
              <div className="avatar-circle">{user.username.charAt(0).toUpperCase()}</div>
              <div className="user-info-sidebar">
                <span className="user-name">{user.username}</span>
                <span className={`role-pill role-${user.role}`}>{user.role}</span>
              </div>
            </div>
          </div>
          
          <nav className="sidebar-menu">
            <div className="menu-section">
              <button 
                className={`menu-item ${currentView === 'profile' ? 'active' : ''}`}
                onClick={() => navigate('/profile')}
              >
                <span className="menu-icon">👤</span>
                <span className="menu-label">Profile</span>
              </button>
              
              <button 
                className={`menu-item ${currentView === 'blog' ? 'active' : ''}`}
                onClick={() => navigate('/blog')}
              >
                <span className="menu-icon">📝</span>
                <span className="menu-label">Blog</span>
              </button>

              <button 
                className={`menu-item ${currentView === 'follow' ? 'active' : ''}`}
                onClick={() => navigate('/follow')}
              >
                <span className="menu-icon">👥</span>
                <span className="menu-label">Following</span>
              </button>
              
              <button 
                className={`menu-item ${currentView === 'tours' ? 'active' : ''}`}
                onClick={() => navigate('/tours')}
              >
                <span className="menu-icon">🗺️</span>
                <span className="menu-label">Tours</span>
              </button>
            </div>

            {user.role === 'tourist' && (
              <div className="menu-section">
                <div className="section-divider">Tourist</div>
                <button 
                  className={`menu-item ${currentView === 'position' ? 'active' : ''}`}
                  onClick={() => navigate('/position')}
                >
                  <span className="menu-icon">📍</span>
                  <span className="menu-label">Position</span>
                </button>
                <button 
                  className={`menu-item ${currentView === 'cart' ? 'active' : ''}`}
                  onClick={() => navigate('/cart')}
                >
                  <span className="menu-icon">🛒</span>
                  <span className="menu-label">Cart</span>
                </button>
                <button 
                  className={`menu-item ${currentView === 'execution' ? 'active' : ''}`}
                  onClick={() => navigate('/execution')}
                >
                  <span className="menu-icon">🎯</span>
                  <span className="menu-label">Execution</span>
                </button>
              </div>
            )}
            
            {user.role === 'guide' && (
              <div className="menu-section">
                <div className="section-divider">Guide</div>
                <button 
                  className={`menu-item ${currentView === 'create-tour' ? 'active' : ''}`}
                  onClick={() => navigate('/create-tour')}
                >
                  <span className="menu-icon">✨</span>
                  <span className="menu-label">Create Tour</span>
                </button>
              </div>
            )}
            
            {user.role === 'administrator' && (
              <div className="menu-section">
                <div className="section-divider">Admin</div>
                <button 
                  className={`menu-item ${currentView === 'admin' ? 'active' : ''}`}
                  onClick={() => navigate('/admin')}
                >
                  <span className="menu-icon">⚙️</span>
                  <span className="menu-label">Admin Panel</span>
                </button>
              </div>
            )}
          </nav>

          <div className="sidebar-footer">
            <button className="logout-button" onClick={handleLogout}>
              <span className="menu-icon">🚪</span>
              <span className="menu-label">Logout</span>
            </button>
          </div>
        </aside>

        <main className="content-area">
          <Routes>
            <Route path="/profile" element={<ProfileManagement token={token} />} />
            <Route path="/blog" element={<BlogManagement token={token} />} />
            <Route path="/blog/:id" element={<BlogPost token={token} />} />
            <Route path="/follow" element={<FollowManagement token={token} />} />
            <Route path="/tours" element={<TourViewer />} />
            {user.role === 'tourist' && (
              <>
                <Route path="/position" element={<PositionSimulator userToken={token} />} />
                <Route path="/cart" element={<ShoppingCart token={token} />} />
                <Route path="/execution" element={<TourExecution token={token} />} />
              </>
            )}
            {user.role === 'guide' && (
              <Route path="/create-tour" element={<TourCreator />} />
            )}
            {user.role === 'administrator' && (
              <Route path="/admin" element={<AdminDashboard token={token} />} />
            )}
            <Route path="/" element={
              <div className="home-dashboard">
                <div className="hero-section">
                  <h1 className="hero-title">Welcome Back, {user.username}! 👋</h1>
                  <p className="hero-subtitle">Ready to explore your travel adventures?</p>
                </div>
                
                <div className="info-cards">
                  <div className="info-card gradient-blue">
                    <div className="card-icon">👤</div>
                    <div className="card-content">
                      <h3>Username</h3>
                      <p>{user.username}</p>
                    </div>
                  </div>
                  
                  <div className="info-card gradient-purple">
                    <div className="card-icon">📧</div>
                    <div className="card-content">
                      <h3>Email</h3>
                      <p>{user.email}</p>
                    </div>
                  </div>
                  
                  <div className="info-card gradient-green">
                    <div className="card-icon">🎭</div>
                    <div className="card-content">
                      <h3>Role</h3>
                      <p className="capitalize">{user.role}</p>
                    </div>
                  </div>
                  
                  <div className="info-card gradient-orange">
                    <div className="card-icon">✓</div>
                    <div className="card-content">
                      <h3>Status</h3>
                      <p>{user.status === 'active' ? 'Active' : 'Blocked'}</p>
                    </div>
                  </div>
                </div>

                <div className="actions-section">
                  <h2 className="section-title">Quick Actions</h2>
                  <div className="action-grid">
                    <button 
                      className="action-card card-profile"
                      onClick={() => navigate('/profile')}
                    >
                      <span className="action-icon">👤</span>
                      <span className="action-title">Manage Profile</span>
                      <span className="action-desc">Update your information</span>
                    </button>
                    
                    <button 
                      className="action-card card-blog"
                      onClick={() => navigate('/blog')}
                    >
                      <span className="action-icon">📝</span>
                      <span className="action-title">Blog Posts</span>
                      <span className="action-desc">Share your stories</span>
                    </button>
                    
                    <button 
                      className="action-card card-follow"
                      onClick={() => navigate('/follow')}
                    >
                      <span className="action-icon">👥</span>
                      <span className="action-title">Following</span>
                      <span className="action-desc">Connect with others</span>
                    </button>
                    
                    <button 
                      className="action-card card-tours"
                      onClick={() => navigate('/tours')}
                    >
                      <span className="action-icon">🗺️</span>
                      <span className="action-title">Browse Tours</span>
                      <span className="action-desc">Discover adventures</span>
                    </button>
                    
                    {user.role === 'tourist' && (
                      <button 
                        className="action-card card-position"
                        onClick={() => navigate('/position')}
                      >
                        <span className="action-icon">📍</span>
                        <span className="action-title">Position</span>
                        <span className="action-desc">Track your location</span>
                      </button>
                    )}
                    
                    {user.role === 'guide' && (
                      <button 
                        className="action-card card-create"
                        onClick={() => navigate('/create-tour')}
                      >
                        <span className="action-icon">✨</span>
                        <span className="action-title">Create Tour</span>
                        <span className="action-desc">Design new experiences</span>
                      </button>
                    )}
                    
                    {user.role === 'administrator' && (
                      <button 
                        className="action-card card-admin"
                        onClick={() => navigate('/admin')}
                      >
                        <span className="action-icon">⚙️</span>
                        <span className="action-title">Admin Panel</span>
                        <span className="action-desc">Manage the system</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            } />
          </Routes>
        </main>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-background">
        <div className="gradient-orb orb-1"></div>
        <div className="gradient-orb orb-2"></div>
        <div className="gradient-orb orb-3"></div>
      </div>
      
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">
            <div className="auth-logo-icon">🌍</div>
            <h1 className="auth-logo-text">SOA Tours</h1>
          </div>
          <h2 className="auth-title">
            {isLogin ? 'Welcome Back' : 'Join Us Today'}
          </h2>
          <p className="auth-subtitle">
            {isLogin ? 'Sign in to continue your journey' : 'Start your travel adventure'}
          </p>
        </div>
        
        {error && (
          <div className="alert alert-error">
            <span className="alert-icon">⚠️</span>
            <span>{error}</span>
          </div>
        )}
        
        {message && (
          <div className="alert alert-success">
            <span className="alert-icon">✓</span>
            <span>{message}</span>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="auth-form">
          <div className="input-group">
            <label className="input-label">Username</label>
            <input
              type="text"
              name="username"
              className="input-field"
              placeholder="Enter your username"
              value={formData.username}
              onChange={handleInputChange}
              required
            />
          </div>
          
          {!isLogin && (
            <div className="input-group">
              <label className="input-label">Email Address</label>
              <input
                type="email"
                name="email"
                className="input-field"
                placeholder="Enter your email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </div>
          )}
          
          <div className="input-group">
            <label className="input-label">Password</label>
            <input
              type="password"
              name="password"
              className="input-field"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleInputChange}
              required
            />
          </div>
          
          {!isLogin && (
            <div className="input-group">
              <label className="input-label">Select Your Role</label>
              <select
                name="role"
                className="input-field select-field"
                value={formData.role}
                onChange={handleInputChange}
                required
              >
                <option value="tourist">🧳 Tourist</option>
                <option value="guide">🎯 Guide</option>
                <option value="administrator">⚙️ Administrator</option>
              </select>
            </div>
          )}
          
          <button type="submit" className="submit-button">
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>
        
        <div className="auth-toggle">
          <button
            type="button"
            className="toggle-button"
            onClick={() => {
              setIsLogin(!isLogin);
              setMessage('');
              setError('');
              setFormData({
                username: '',
                email: '',
                password: '',
                role: 'tourist' as UserRole
              });
            }}
          >
            {isLogin 
              ? "Don't have an account? Sign up" 
              : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  );
}

function App(): JSX.Element {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}

export default App;