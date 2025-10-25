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
  // Determine current view from URL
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
      <div className="app-container">
        <nav className="navigation">
          <div className="nav-header">
            <h1>SOA System</h1>
            <div className="user-info-nav">
              <span className="welcome">Welcome, {user.username}</span>
              <span className={`role-badge ${user.role}`}>{user.role}</span>
            </div>
          </div>
          
          <div className="nav-buttons">
            <button 
              className={`nav-btn ${currentView === 'profile' ? 'active' : ''}`}
              onClick={() => navigate('/profile')}
            >
              My Profile
            </button>
            
            <button 
              className={`nav-btn ${currentView === 'blog' ? 'active' : ''}`}
              onClick={() => navigate('/blog')}
            >
              Blog
            </button>

            <button 
              className={`nav-btn ${currentView === 'follow' ? 'active' : ''}`}
              onClick={() => navigate('/follow')}
            >
              Following
            </button>
            
            <button 
              className={`nav-btn ${currentView === 'tours' ? 'active' : ''}`}
              onClick={() => navigate('/tours')}
            >
              Tours
            </button>

            {user.role === 'tourist' && (
              <>
                <button 
                  className={`nav-btn ${currentView === 'position' ? 'active' : ''}`}
                  onClick={() => navigate('/position')}
                >
                  Position Simulator
                </button>
                <button 
                  className={`nav-btn cart-btn ${currentView === 'cart' ? 'active' : ''}`}
                  onClick={() => navigate('/cart')}
                >
                  🛒 Cart
                </button>
                <button 
                  className={`nav-btn ${currentView === 'execution' ? 'active' : ''}`}
                  onClick={() => navigate('/execution')}
                >
                  🎯 Tour Execution
                </button>
              </>
            )}
            
            {user.role === 'guide' && (
              <button 
                className={`nav-btn ${currentView === 'create-tour' ? 'active' : ''}`}
                onClick={() => navigate('/create-tour')}
              >
                Create Tour
              </button>
            )}
            
            {user.role === 'administrator' && (
            <button 
              className={`nav-btn ${currentView === 'admin' ? 'active' : ''}`}
              onClick={() => navigate('/admin')}
            >
              Admin Panel
            </button>
            )}
            
            <button className="nav-btn logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </nav>

        <main className="main-content">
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
              <div className="dashboard-home">
                <div className="welcome-section">
                  <h2>Welcome to SOA System!</h2>
                  <div className="user-details">
                    <p><strong>Username:</strong> {user.username}</p>
                    <p><strong>Email:</strong> {user.email}</p>
                    <p><strong>Role:</strong> {user.role}</p>
                    <p><strong>Status:</strong> {user.status === 'active' ? 'Active' : 'Blocked'}</p>
                    <p><strong>ID:</strong> {user.id}</p>
                  </div>
                  <div className="quick-actions">
                    <button 
                      className="btn btn-secondary"
                      onClick={() => navigate('/profile')}
                    >
                      Manage Profile
                    </button>
                    <button 
                      className="btn btn-secondary"
                      onClick={() => navigate('/blog')}
                    >
                      Blog Posts
                    </button>
                    <button 
                      className="btn btn-secondary"
                      onClick={() => navigate('/follow')}
                    >
                      Following & Followers
                    </button>
                    <button 
                      className="btn btn-secondary"
                      onClick={() => navigate('/tours')}
                    >
                      Tours
                    </button>
                    {user.role === 'tourist' && (
                      <button 
                        className="btn btn-secondary"
                        onClick={() => navigate('/position')}
                      >
                        Position Simulator
                      </button>
                    )}
                    {user.role === 'guide' && (
                      <button 
                        className="btn btn-secondary"
                        onClick={() => navigate('/create-tour')}
                      >
                        Create Tour
                      </button>
                    )}
                    {user.role === 'administrator' && (
                      <button 
                        className="btn btn-secondary"
                        onClick={() => navigate('/admin')}
                      >
                        Admin Panel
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
    <div className="container">
      <div className="auth-form">
        <h1 className="form-title">
          {isLogin ? 'Login' : 'Register'}
        </h1>
        
        {error && <div className="error">{error}</div>}
        {message && <div className="success">{message}</div>}
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username:</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleInputChange}
              required
            />
          </div>
          
          {!isLogin && (
            <div className="form-group">
              <label>Email:</label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                required
              />
            </div>
          )}
          
          <div className="form-group">
            <label>Password:</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              required
            />
          </div>
          
          {!isLogin && (
            <div className="form-group">
              <label>Role:</label>
              <select
                name="role"
                value={formData.role}
                onChange={handleInputChange}
                required
              >
                <option value="tourist">Tourist</option>
                <option value="guide">Guide</option>
                <option value="administrator">Administrator</option>
              </select>
            </div>
          )}
          
          <button type="submit" className="btn">
            {isLogin ? 'Login' : 'Register'}
          </button>
        </form>
        
        <div className="form-toggle">
          <button
            type="button"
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
              ? 'Don\'t have an account? Register' 
              : 'Already have an account? Login'}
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