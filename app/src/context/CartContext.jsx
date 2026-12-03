import React, { createContext, useContext, useState, useEffect } from 'react';
import { emitGlobalActionNotice } from './ActionFeedbackContext';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('gw_ecommerce_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('gw_ecommerce_cart', JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addToCart = (product, quantity = 1, variant = null) => {
    const unitPrice = variant
      ? variant.sale_price || variant.price
      : product.sale_price || product.regular_price || product.effective_price;
    const key = variant ? `${product.id}-v-${variant.id}` : `${product.id}`;

    setItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.key === key);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: updated[existingIdx].quantity + quantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          key,
          product_id: product.id,
          product_name: product.name,
          sku: variant ? variant.sku : product.sku,
          variant_id: variant ? variant.id : null,
          variant_name: variant ? variant.name : '',
          unit_price: Number(unitPrice),
          quantity: Number(quantity),
          image: product.main_image,
          capacity_label: product.capacity_label,
        },
      ];
    });
    setCartOpen(true);
    emitGlobalActionNotice({
      title: 'Added to Cart',
      message: `${product.name}${variant ? ` (${variant.name})` : ''} × ${quantity} added to equipment cart`,
      category: 'created',
    });
  };

  const updateQuantity = (key, nextQty) => {
    if (nextQty <= 0) {
      removeFromCart(key);
      return;
    }
    setItems((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: nextQty } : item))
    );
  };

  const removeFromCart = (key) => {
    setItems((prev) => {
      const target = prev.find((i) => i.key === key);
      if (target) {
        emitGlobalActionNotice({
          title: 'Removed from Cart',
          message: `Removed "${target.product_name}" from equipment cart`,
          category: 'deleted',
        });
      }
      return prev.filter((item) => item.key !== key);
    });
  };

  const clearCart = () => {
    setItems([]);
  };

  const totalCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.unit_price * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        cartOpen,
        setCartOpen,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        totalCount,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
