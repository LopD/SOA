import React, { useState, useEffect, ChangeEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios, { AxiosError } from 'axios';

interface Blog {
  id: string;
  title: string;
  description: string;
  description_html: string;
  created_at: string;
  updated_at: string;
  author_id: number;
  author_name: string;
  images: BlogImage[];
  comments: Comment[];
  likes: Like[];
  likes_count: number;
  comments_count: number;
}

interface BlogImage {
  id: string;
  image: string;
  alt_text: string;
  uploaded_at: string;
}

interface Comment {
  id: string;
  author_id: number;
  author_name: string;
  text: string;
  created_at: string;
  updated_at: string;
}

interface Like {
  id: string;
  author_id: number;
  author_name: string;
  created_at: string;
}

interface CommentFormData {
  text: string;
}

interface BlogPostProps {
  token: string;
}

interface ErrorResponse {
  error: string;
}

const BLOG_API_URL = 'http://localhost:8080/api/blog';

const BlogPost: React.FC<BlogPostProps> = ({ token }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [blog, setBlog] = useState<Blog | null>(null);
  const [commentFormData, setCommentFormData] = useState<CommentFormData>({
    text: ''
  });
  const [message, setMessage] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (id) {
      fetchBlogDetails(id);
    }
  }, [id]);

  const fetchBlogDetails = async (blogId: string): Promise<void> => {
    try {
      setLoading(true);
      const response = await axios.get<Blog>(`${BLOG_API_URL}/${blogId}`);
      setBlog(response.data);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error loading blog');
    } finally {
      setLoading(false);
    }
  };

  const handleCommentFormChange = (e: ChangeEvent<HTMLTextAreaElement>): void => {
    setCommentFormData({ text: e.target.value });
  };

  const handleAddComment = async (): Promise<void> => {
    if (!commentFormData.text.trim() || !blog) return;

    try {
      await axios.post(
        `${BLOG_API_URL}/${blog.id}/add_comment/`,
        { text: commentFormData.text },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setCommentFormData({ text: '' });
      fetchBlogDetails(blog.id);
      setMessage('Comment added!');
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error adding comment');
    }
  };

  const handleToggleLike = async (): Promise<void> => {
    if (!blog) return;

    try {
      const response = await axios.post(
        `${BLOG_API_URL}/${blog.id}/toggle_like/`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      // Update the message based on the action
      const action = response.data.action;
      const message = action === 'added' ? 'Post liked!' : 'Like removed!';
      setMessage(message);
      setTimeout(() => setMessage(''), 2000);

      fetchBlogDetails(blog.id);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || 'Error liking post');
    }
  };

  const formatDate = (dateString: string): string => {
    return new Date(dateString).toLocaleString('en-US');
  };

  const getCurrentUserId = (): number => {
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      return payload.id;
    } catch {
      return 0;
    }
  };

  const isUserLiked = (blog: Blog): boolean => {
    const userId = getCurrentUserId();
    return blog.likes.some(like => like.author_id === userId);
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (error && !blog) {
    return (
      <div className="error-page">
        <h2>Error</h2>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={() => navigate('/blog')}>
          Back to Blog
        </button>
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="error-page">
        <h2>Blog post not found</h2>
        <button className="btn btn-primary" onClick={() => navigate('/blog')}>
          Back to Blog
        </button>
      </div>
    );
  }

  return (
    <div className="blog-post-page">
      <div className="blog-post-header">
        <button 
          className="btn btn-outline btn-sm back-button"
          onClick={() => navigate('/blog')}
        >
          ← Back to Blog
        </button>
        
        <div className="blog-post-meta">
          <h1 className="blog-post-title">{blog.title}</h1>
          <div className="blog-post-info">
            <span>Author: {blog.author_name}</span>
            <span>Created: {formatDate(blog.created_at)}</span>
            {blog.updated_at !== blog.created_at && (
              <span>Updated: {formatDate(blog.updated_at)}</span>
            )}
          </div>
        </div>
      </div>

      {error && <div className="error">{error}</div>}
      {message && <div className="success">{message}</div>}

      <div className="blog-post-content">
        <div 
          className="blog-description"
          dangerouslySetInnerHTML={{ __html: blog.description_html }}
        />

        {blog.images.length > 0 && (
          <div className="blog-images">
            <h3>Images</h3>
            <div className="images-grid">
              {blog.images.map((image) => (
                <img
                  key={image.id}
                  src={`${BLOG_API_URL.replace('/api', '')}${image.image}`}
                  alt={image.alt_text || 'Blog image'}
                  className="blog-image"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="blog-post-interactions">
        <div className="interaction-buttons">
          <button
            className={`btn btn-sm ${isUserLiked(blog) ? 'btn-primary' : 'btn-outline'}`}
            onClick={handleToggleLike}
          >
            {isUserLiked(blog) ? '❤️' : '🤍'} {blog.likes_count}
          </button>
          <span className="comment-count">💬 {blog.comments_count}</span>
        </div>
      </div>

      <div className="comments-section">
        <h3>Comments ({blog.comments_count})</h3>
        
        <div className="add-comment">
          <h4>Add Comment</h4>
          <textarea
            value={commentFormData.text}
            onChange={handleCommentFormChange}
            placeholder="Add a comment..."
            rows={4}
          />
          <button
            className="btn btn-primary"
            onClick={handleAddComment}
            disabled={!commentFormData.text.trim()}
          >
            Add Comment
          </button>
        </div>

        <div className="comments-list">
          {blog.comments.length === 0 ? (
            <p className="no-comments">No comments yet.</p>
          ) : (
            blog.comments.map((comment) => (
              <div key={comment.id} className="comment">
                <div className="comment-header">
                  <strong>{comment.author_name}</strong>
                  <span className="comment-date">
                    {formatDate(comment.created_at)}
                    {comment.updated_at !== comment.created_at && ' (edited)'}
                  </span>
                </div>
                <div className="comment-text">{comment.text}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default BlogPost;