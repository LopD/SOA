import React, { useState, useEffect, ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import axios, { AxiosError } from 'axios';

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

// interface BlogImage {
//   id: string;
//   image: string;
//   alt_text: string;
//   uploaded_at: string;
// }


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
        Array.from(blogFormData.images).forEach((file, index) => {
          formData.append('images', file);
        });
      }

      await axios.post(`${BLOG_API_URL}/blogs/`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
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
    return new Date(dateString).toLocaleString('en-US');
  };


  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="blog-management">
      <div className="section-header">
        <h2>Blog Posts</h2>
        <button 
          className="btn btn-primary"
          onClick={() => setShowCreateForm(!showCreateForm)}
        >
          {showCreateForm ? 'Cancel' : 'Create New Blog'}
        </button>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      {showCreateForm && (
        <div className="blog-form-container">
          <h3>Create New Blog</h3>
          <form onSubmit={handleCreateBlog} className="blog-form">
            <div className="form-group">
              <label>Title:</label>
              <input
                type="text"
                name="title"
                value={blogFormData.title}
                onChange={handleBlogFormChange}
                required
              />
            </div>

            <div className="form-group">
              <label>Description (markdown supported):</label>
              <textarea
                name="description"
                value={blogFormData.description}
                onChange={handleBlogFormChange}
                rows={8}
                placeholder="You can use markdown syntax..."
                required
              />
            </div>

            <div className="form-group">
              <label>Images (optional):</label>
              <input
                type="file"
                name="images"
                onChange={handleBlogFormChange}
                multiple
                accept="image/*"
              />
            </div>

            <div className="form-buttons">
              <button type="submit" className="btn btn-primary">
                Create Blog
              </button>
              <button 
                type="button" 
                className="btn btn-secondary"
                onClick={() => setShowCreateForm(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="blogs-container">
        {blogs.length === 0 ? (
          <p>No blogs available.</p>
        ) : (
          <div className="blogs-grid">
            {blogs.map((blog) => (
              <div key={blog.id} className="blog-card">
                <div className="blog-header">
                  <h3 
                    onClick={() => navigate(`/blog/${blog.id}`)} 
                    className="blog-title"
                  >
                    {blog.title}
                  </h3>
                  <div className="blog-meta">
                    <span>Author: {blog.author_name}</span>
                    <span>{formatDate(blog.created_at)}</span>
                  </div>
                </div>

                <div className="blog-preview">
                  {blog.description.length > 150 
                    ? `${blog.description.substring(0, 150)}...`
                    : blog.description
                  }
                </div>

                <div className="blog-stats">
                  <span>❤️ {blog.likes_count}</span>
                  <span>💬 {blog.comments_count}</span>
                </div>

                <div className="blog-actions">
                  <button 
                    className="btn btn-sm btn-primary"
                    onClick={() => navigate(`/blog/${blog.id}`)}
                  >
                    Read More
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