import React, { useState, useEffect, ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios, { AxiosError } from 'axios';
import './BlogManagement.css';

interface Blog {
  id: string;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  author_id: number;
  author_name: string;
  likes_count: number;
  comments_count: number;
}

interface BlogFormData {
  title: string;
  description: string;
  images: FileList | null;
}

interface BlogManagementProps {
  token: string;
}

interface ErrorResponse {
  error: string;
}

const BLOG_API_URL = 'http://localhost:8080/api/blog';

const BlogManagement: React.FC<BlogManagementProps> = ({ token }) => {
  const navigate = useNavigate();
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [blogFormData, setBlogFormData] = useState<BlogFormData>({
    title: '',
    description: '',
    images: null
  });
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    fetchBlogs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchBlogs = async (): Promise<void> => {
    try {
      setLoading(true);
      const response = await axios.get<{results: Blog[]}>(`${BLOG_API_URL}/blogs/`);
      setBlogs(response.data.results || []);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error loading blogs');
    } finally {
      setLoading(false);
    }
  };

  const handleBlogFormChange = (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>): void => {
    const { name, value, files } = e.target as HTMLInputElement;
    if (name === 'images' && files) {
      setBlogFormData({ ...blogFormData, images: files });
    } else {
      setBlogFormData({ ...blogFormData, [name]: value });
    }
  };

  const handleCreateBlog = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setMessage('');
    setError('');

    try {
      const formData = new FormData();
      formData.append('title', blogFormData.title);
      formData.append('description', blogFormData.description);
      
      if (blogFormData.images) {
        Array.from(blogFormData.images).forEach((file) => {
          formData.append('images', file);
        });
      }

      await axios.post(`${BLOG_API_URL}/blogs/`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          // 'Content-Type': 'multipart/form-data'
        }
      });

      setMessage('Blog created successfully!');
      setBlogFormData({ title: '', description: '', images: null });
      setShowCreateForm(false);
      fetchBlogs();
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error creating blog');
    }
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="blog-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading blog posts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="blog-container">
      <div className="blog-hero">
        <div className="hero-content">
          <h1 className="hero-title">
            <span className="hero-icon">📝</span>
            Blog Posts
          </h1>
          <p className="hero-subtitle">Share your travel stories and experiences</p>
        </div>
        <button 
          className={`create-blog-btn ${showCreateForm ? 'active' : ''}`}
          onClick={() => setShowCreateForm(!showCreateForm)}
        >
          <span className="btn-icon">{showCreateForm ? '✕' : '✨'}</span>
          <span>{showCreateForm ? 'Close Form' : 'Write New Blog'}</span>
        </button>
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

      {showCreateForm && (
        <div className="create-form-wrapper">
          <div className="create-form-card">
            <div className="form-card-header">
              <h2 className="form-card-title">
                <span className="form-icon">✍️</span>
                Create New Blog Post
              </h2>
            </div>
            
            <form onSubmit={handleCreateBlog} className="create-blog-form">
              <div className="form-field">
                <label htmlFor="title" className="field-label">
                  Blog Title
                  <span className="label-required">*</span>
                </label>
                <input
                  type="text"
                  id="title"
                  name="title"
                  className="field-input"
                  placeholder="Enter an engaging title..."
                  value={blogFormData.title}
                  onChange={handleBlogFormChange}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="description" className="field-label">
                  Content
                  <span className="label-required">*</span>
                  <span className="label-hint">Markdown syntax supported</span>
                </label>
                <textarea
                  id="description"
                  name="description"
                  className="field-textarea"
                  placeholder="Share your story... You can use markdown for formatting (e.g., **bold**, *italic*, # headings)"
                  value={blogFormData.description}
                  onChange={handleBlogFormChange}
                  rows={10}
                  required
                />
                <div className="character-count">
                  {blogFormData.description.length} characters
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="images" className="field-label">
                  Images
                  <span className="label-hint">Upload multiple images (optional)</span>
                </label>
                <label htmlFor="images" className="file-input-label">
                  <span className="label-icon">🖼️</span>
                  <span className="label-text">
                    {blogFormData.images && blogFormData.images.length > 0
                      ? `${blogFormData.images.length} file(s) selected`
                      : 'Choose images'}
                  </span>
                </label>
                <input
                  type="file"
                  id="images"
                  name="images"
                  className="file-input-hidden"
                  onChange={handleBlogFormChange}
                  multiple
                  accept="image/*"
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="submit-btn">
                  <span className="btn-icon">🚀</span>
                  Publish Blog Post
                </button>
                <button 
                  type="button" 
                  className="cancel-btn"
                  onClick={() => setShowCreateForm(false)}
                >
                  <span className="btn-icon">✕</span>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="blogs-section">
        {blogs.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3 className="empty-title">No Blog Posts Yet</h3>
            <p className="empty-text">Be the first to share your travel story!</p>
            <button 
              className="empty-cta"
              onClick={() => setShowCreateForm(true)}
            >
              Create Your First Blog
            </button>
          </div>
        ) : (
          <div className="blogs-grid">
            {blogs.map((blog) => (
              <div key={blog.id} className="blog-card">
                <div className="blog-card-header">
                  <h3 
                    onClick={() => navigate(`/blog/${blog.id}`)} 
                    className="blog-card-title"
                  >
                    {blog.title}
                  </h3>
                  <div className="blog-author-info">
                    <div className="author-avatar">
                      {blog.author_name.charAt(0).toUpperCase()}
                    </div>
                    <div className="author-details">
                      <span className="author-name">{blog.author_name}</span>
                      <span className="blog-date">{formatDate(blog.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="blog-card-body">
                  <p className="blog-preview">
                    {blog.description.length > 200 
                      ? `${blog.description.substring(0, 200)}...`
                      : blog.description
                    }
                  </p>
                </div>

                <div className="blog-card-footer">
                  <div className="blog-stats">
                    <div className="stat-item">
                      <span className="stat-icon">❤️</span>
                      <span className="stat-value">{blog.likes_count}</span>
                    </div>
                    <div className="stat-item">
                      <span className="stat-icon">💬</span>
                      <span className="stat-value">{blog.comments_count}</span>
                    </div>
                  </div>
                  <button 
                    className="read-more-btn"
                    onClick={() => navigate(`/blog/${blog.id}`)}
                  >
                    <span>Read More</span>
                    <span className="btn-arrow">→</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BlogManagement;