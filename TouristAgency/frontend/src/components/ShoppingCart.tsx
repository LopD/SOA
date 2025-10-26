import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './ShoppingCart.css';

interface CartItem {
  tourId: string;
  tourName: string;
  price: number;
}

interface ShoppingCartProps {
  token: string;
}

const ShoppingCart: React.FC<ShoppingCartProps> = ({ token }) => {
  const [cart, setCart] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [checkingOut, setCheckingOut] = useState<boolean>(false);
  const [message, setMessage] = useState<string>('');

  useEffect(() => {
    fetchCart();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchCart = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`http://localhost:8080/api/cart`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCart(response.data);
    } catch (error: any) {
      console.error('Error fetching cart:', error);
      setMessage('Error loading cart');
    } finally {
      setLoading(false);
    }
  };

  const removeFromCart = async (tourId: string) => {
    try {
      await axios.delete(`http://localhost:8080/api/cart/remove/${tourId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage('Tour removed from cart');
      fetchCart();
    } catch (error: any) {
      console.error('Error removing from cart:', error);
      setMessage('Error removing tour from cart');
    }
    setTimeout(() => setMessage(''), 3000);
  };

  const checkout = async () => {
    if (!cart || cart.items.length === 0) return;

    try {
      setCheckingOut(true);
      const response = await axios.post(`http://localhost:8080/api/cart/checkout`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      setMessage(`Checkout successful! Purchased ${response.data.purchaseTokens.length} tours.`);
      fetchCart();
    } catch (error: any) {
      console.error('Error during checkout:', error);
      setMessage('Error during checkout');
    } finally {
      setCheckingOut(false);
    }
    setTimeout(() => setMessage(''), 5000);
  };

  if (loading) {
    return (
      <div className="cart-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Loading your cart...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-container">
      <div className="cart-hero">
        <div className="hero-content">
          <h1 className="hero-title">
            <span className="hero-icon">🛒</span>
            Shopping Cart
          </h1>
          <p className="hero-subtitle">
            {cart && cart.items.length > 0 
              ? `${cart.items.length} tour${cart.items.length !== 1 ? 's' : ''} in your cart`
              : 'Your cart is empty'
            }
          </p>
        </div>
      </div>

      {message && (
        <div className={`notification ${message.includes('Error') ? 'notification-error' : 'notification-success'}`}>
          <span className="notification-icon">{message.includes('Error') ? '⚠️' : '✓'}</span>
          <span className="notification-text">{message}</span>
        </div>
      )}

      {!cart || cart.items.length === 0 ? (
        <div className="empty-cart">
          <div className="empty-icon">🛒</div>
          <h2 className="empty-title">Your Cart is Empty</h2>
          <p className="empty-text">Discover amazing tours and add them to your cart!</p>
          <div className="empty-features">
            <div className="feature-item">
              <span className="feature-icon">🗺️</span>
              <span className="feature-text">Browse exciting tours</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">💰</span>
              <span className="feature-text">Great prices</span>
            </div>
            <div className="feature-item">
              <span className="feature-icon">⭐</span>
              <span className="feature-text">Verified reviews</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items-section">
            <div className="section-header">
              <h3 className="section-title">
                <span className="section-icon">📦</span>
                Your Tours
              </h3>
              <span className="items-count">{cart.items.length} item{cart.items.length !== 1 ? 's' : ''}</span>
            </div>

            <div className="items-list">
              {cart.items.map((item: CartItem, index: number) => (
                <div key={index} className="cart-item-card">
                  <div className="item-number">{index + 1}</div>
                  <div className="item-details">
                    <h4 className="item-name">{item.tourName}</h4>
                    <div className="item-meta">
                      <span className="item-badge">Tour Package</span>
                    </div>
                  </div>
                  <div className="item-price">
                    <span className="price-label">Price</span>
                    <span className="price-value">€{item.price.toFixed(2)}</span>
                  </div>
                  <button
                    onClick={() => removeFromCart(item.tourId)}
                    className="remove-button"
                    title="Remove from cart"
                  >
                    <span className="remove-icon">🗑️</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="cart-summary-section">
            <div className="summary-card">
              <div className="summary-header">
                <h3 className="summary-title">
                  <span className="summary-icon">💰</span>
                  Order Summary
                </h3>
              </div>

              <div className="summary-body">
                <div className="summary-row">
                  <span className="summary-label">Subtotal</span>
                  <span className="summary-value">€{cart.totalPrice.toFixed(2)}</span>
                </div>
                <div className="summary-row">
                  <span className="summary-label">Items</span>
                  <span className="summary-value">{cart.items.length}</span>
                </div>
                <div className="summary-divider"></div>
                <div className="summary-row total-row">
                  <span className="summary-label-total">Total</span>
                  <span className="summary-value-total">€{cart.totalPrice.toFixed(2)}</span>
                </div>
              </div>

              <div className="summary-footer">
                <button
                  onClick={checkout}
                  disabled={checkingOut}
                  className="checkout-button"
                >
                  {checkingOut ? (
                    <>
                      <span className="btn-spinner"></span>
                      Processing...
                    </>
                  ) : (
                    <>
                      <span className="btn-icon">💳</span>
                      BUY
                    </>
                  )}
                </button>

                <div className="security-badges">
                  <div className="security-badge">
                    <span className="badge-icon">🔒</span>
                    <span className="badge-text">Secure Payment</span>
                  </div>
                  <div className="security-badge">
                    <span className="badge-icon">✓</span>
                    <span className="badge-text">Instant Access</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="info-card">
              <div className="info-header">
                <span className="info-icon">ℹ️</span>
                <h4 className="info-title">What's Included?</h4>
              </div>
              <ul className="info-list">
                <li className="info-item">
                  <span className="check-icon">✓</span>
                  <span>Complete tour access</span>
                </li>
                <li className="info-item">
                  <span className="check-icon">✓</span>
                  <span>All key points unlocked</span>
                </li>
                <li className="info-item">
                  <span className="check-icon">✓</span>
                  <span>GPS navigation</span>
                </li>
                <li className="info-item">
                  <span className="check-icon">✓</span>
                  <span>Lifetime access</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShoppingCart;