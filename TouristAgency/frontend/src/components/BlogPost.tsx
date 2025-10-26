import React, { useState, useEffect, ChangeEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios, { AxiosError } from "axios";
import styles from "./BlogPost.module.css";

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

const BLOG_API_URL = "http://localhost:8080/api/blog";

const BlogPost: React.FC<BlogPostProps> = ({ token }) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [blog, setBlog] = useState<Blog | null>(null);
  const [commentFormData, setCommentFormData] = useState<CommentFormData>({
    text: "",
  });
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");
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
      console.log("response.data=",response.data);
      setBlog(response.data);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || "Error loading blog");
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
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      setCommentFormData({ text: "" });
      fetchBlogDetails(blog.id);
      setMessage("Comment added!");
      setTimeout(() => setMessage(""), 3000);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || "Error adding comment");
    }
  };

  const handleToggleLike = async (): Promise<void> => {
    if (!blog) return;

    try {
      const response = await axios.post(
        `${BLOG_API_URL}/${blog.id}/toggle_like/`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const action = response.data.action;
      const msg = action === "added" ? "Post liked!" : "Like removed!";
      setMessage(msg);
      setTimeout(() => setMessage(""), 2000);
      fetchBlogDetails(blog.id);
    } catch (error) {
      const axiosError = error as AxiosError<ErrorResponse>;
      setError(axiosError.response?.data?.error || "Error liking post");
    }
  };

  const formatDate = (dateString: string): string =>
    new Date(dateString).toLocaleString("en-US");

  const getCurrentUserId = (): number => {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return payload.id;
    } catch {
      return 0;
    }
  };

  const isUserLiked = (blog: Blog): boolean => {
    const userId = getCurrentUserId();
    return blog.likes.some((like) => like.author_id === userId);
  };

  if (loading) return <div className={styles.loading}>Loading...</div>;
  if (error && !blog)
    return (
      <div className={styles.errorPage}>
        <h2>Error</h2>
        <p>{error}</p>
        <button onClick={() => navigate("/blog")} className={styles.backBtn}>
          ← Back to Blog
        </button>
      </div>
    );
  if (!blog)
    return (
      <div className={styles.errorPage}>
        <h2>Blog post not found</h2>
        <button onClick={() => navigate("/blog")} className={styles.backBtn}>
          ← Back to Blog
        </button>
      </div>
    );

  return (
    <div className={styles.container}>
      <div className={styles.left}>
        <button onClick={() => navigate("/blog")} className={styles.backBtn}>
          ← Back
        </button>
        <h1 className={styles.title}>{blog.title}</h1>
        <div className={styles.meta}>
          <span>By {blog.author_name}</span>
          <span>• {formatDate(blog.created_at)}</span>
        </div>

        <div
          className={styles.description}
          dangerouslySetInnerHTML={{ __html: blog.description_html }}
        />

        {blog.images.length > 0 && (
          <div className={styles.images}>
            {blog.images.map((img) => (
              <img
                key={img.id}
                // src={`${BLOG_API_URL.replace("/api", "")}${img.image}`}
                src={`${img.image}`}
                alt={img.alt_text || "Blog image"}
              />
            ))}
          </div>
        )}

        <div className={styles.actions}>
          <button
            className={`${styles.likeBtn} ${
              isUserLiked(blog) ? styles.liked : ""
            }`}
            onClick={handleToggleLike}
          >
            {isUserLiked(blog) ? "❤️" : "🤍"} {blog.likes_count}
          </button>
          <span className={styles.commentIcon}>💬 {blog.comments_count}</span>
        </div>

        {message && <div className={styles.success}>{message}</div>}
        {error && <div className={styles.error}>{error}</div>}
      </div>

      <div className={styles.right}>
        <div className={styles.commentForm}>
          <h3>Add Comment</h3>
          <textarea
            value={commentFormData.text}
            onChange={handleCommentFormChange}
            placeholder="Write something..."
            rows={4}
          />
          <button
            onClick={handleAddComment}
            disabled={!commentFormData.text.trim()}
          >
            Submit
          </button>
        </div>

        <div className={styles.commentsList}>
          <h3>Comments ({blog.comments_count})</h3>
          {blog.comments.length === 0 ? (
            <p className={styles.noComments}>No comments yet.</p>
          ) : (
            blog.comments.map((c) => (
              <div key={c.id} className={styles.comment}>
                <div className={styles.commentHeader}>
                  <strong>{c.author_name}</strong>
                  <span>{formatDate(c.created_at)}</span>
                </div>
                <p>{c.text}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default BlogPost;
