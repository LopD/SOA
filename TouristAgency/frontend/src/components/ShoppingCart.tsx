import React, { useState, useEffect } from 'react';
import axios from 'axios';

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
      fetchCart(); // Refresh cart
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
      fetchCart(); // Refresh cart (should be empty now)
    } catch (error: any) {
      console.error('Error during checkout:', error);
      setMessage('Error during checkout');
    } finally {
      setCheckingOut(false);
    }
    setTimeout(() => setMessage(''), 5000);
  };

  if (loading) {
    return <div className="loading">Loading cart...</div>;
  }

  return (
    <div className="shopping-cart">
      <h2>🛒 Shopping Cart</h2>
      
      {message && (
        <div className={`message ${message.includes('Error') ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      {!cart || cart.items.length === 0 ? (
        <div className="empty-cart">
          <p>Your cart is empty</p>
          <p>Browse tours and add them to your cart!</p>
        </div>
      ) : (
        <div className="cart-content">
          <div className="cart-items">
            <h3>Items in Cart ({cart.items.length})</h3>
            {cart.items.map((item: CartItem, index: number) => (
              <div key={index} className="cart-item">
                <div className="item-info">
                  <h4>{item.tourName}</h4>
                  <p className="price">€{item.price}</p>
                </div>
                <button
                  onClick={() => removeFromCart(item.tourId)}
                  className="remove-btn"
                >
                  🗑️ Remove
                </button>
              </div>
            ))}
          </div>

          <div className="cart-summary">
            <div className="total">
              <h3>Total: €{cart.totalPrice}</h3>
            </div>
            <button
              onClick={checkout}
              disabled={checkingOut}
              className="checkout-btn"
            >
              {checkingOut ? 'Processing...' : '💳 Checkout'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShoppingCart;