import React, { useState, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { CartProvider } from './context/CartContext';
import { ActionFeedbackProvider } from './context/ActionFeedbackContext';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';

// Route-level code splitting for faster mobile initial load & lower memory footprint
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ServicesPage = lazy(() => import('./pages/ServicesPage'));
const ProductsPage = lazy(() => import('./pages/ProductsPage'));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const ShopPage = lazy(() => import('./pages/ShopPage'));
const BlogPage = lazy(() => import('./pages/BlogPage'));
const BlogDetailPage = lazy(() => import('./pages/BlogDetailPage'));

class RouteErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error) {
    const msg = String(error?.message || '');
    if ((msg.includes('dynamically imported module') || msg.includes('ChunkLoadError')) && !sessionStorage.getItem('gwe_chunk_reload')) {
      sessionStorage.setItem('gwe_chunk_reload', '1');
      window.location.reload();
    }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="container py-5 text-center">
          <h4>Page updated — please refresh</h4>
          <button type="button" className="theme-btn border-0 mt-3" onClick={() => window.location.reload()}>
            <span>Reload Page</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteLoadingFallback() {
  return (
    <div
      style={{
        minHeight: '45vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '40px 16px',
      }}
      role="status"
      aria-live="polite"
    >
      <div className="text-center">
        <div
          style={{
            width: 32,
            height: 32,
            border: '3px solid rgba(243,15,15,0.2)',
            borderTopColor: '#f30f0f',
            borderRadius: '50%',
            margin: '0 auto 10px',
            animation: 'spin 0.7s linear infinite',
          }}
        />
        <span className="small text-muted fw-semibold">Loading...</span>
      </div>
    </div>
  );
}

export default function App() {
  const [quoteModalState, setQuoteModalState] = useState({
    open: false,
    subject: '',
  });

  const handleOpenQuote = (subject = '') => {
    setQuoteModalState({
      open: true,
      subject: typeof subject === 'string' ? subject : '',
    });
  };

  const handleCloseQuote = () => {
    setQuoteModalState((prev) => ({ ...prev, open: false }));
  };

  return (
    <ThemeProvider>
      <ActionFeedbackProvider>
        <CartProvider>
          <BrowserRouter>
            <Layout
              onOpenQuote={handleOpenQuote}
              quoteModalState={quoteModalState}
              onCloseQuote={handleCloseQuote}
            >
              <RouteErrorBoundary>
                <Suspense fallback={<RouteLoadingFallback />}>
                  <Routes>
                  <Route path="/" element={<HomePage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/index.html" element={<Navigate to="/" replace />} />
                  <Route path="/about-us" element={<AboutPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/about-us/index.html" element={<Navigate to="/about-us" replace />} />
                  <Route path="/services" element={<ServicesPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/services/index.html" element={<Navigate to="/services" replace />} />
                  <Route path="/products" element={<ProductsPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/products/index.html" element={<Navigate to="/products" replace />} />
                  <Route
                    path="/products/:id"
                    element={<ProductDetailPage onOpenQuote={handleOpenQuote} />}
                  />
                  <Route path="/shop" element={<ShopPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/shop/index.html" element={<Navigate to="/shop" replace />} />
                  <Route path="/blog" element={<BlogPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/blog/:slug" element={<BlogDetailPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/contact-us" element={<ContactPage onOpenQuote={handleOpenQuote} />} />
                  <Route path="/contact-us/index.html" element={<Navigate to="/contact-us" replace />} />
                  {/* Public website never exposes /admin routes */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </RouteErrorBoundary>
            </Layout>
          </BrowserRouter>
        </CartProvider>
      </ActionFeedbackProvider>
    </ThemeProvider>
  );
}
