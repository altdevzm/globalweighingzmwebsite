import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import '../../app/public/assets/css/site.css';
import { ThemeProvider } from '../../app/src/context/ThemeContext';
import { ActionFeedbackProvider } from '../../app/src/context/ActionFeedbackContext';
import AdminDashboardPage from '../../app/src/pages/AdminDashboardPage';

class AdminErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, fontFamily: 'sans-serif', maxWidth: 680, margin: '40px auto' }}>
          <h2 style={{ color: '#f30f0f' }}>Admin Portal Error</h2>
          <pre style={{ background: '#f4f6f9', padding: 16, overflow: 'auto' }}>
            {String(this.state.error?.stack || this.state.error)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

function AdminPortalApp() {
  return (
    <AdminErrorBoundary>
      <ThemeProvider>
        <ActionFeedbackProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Routes>
              <Route path="/" element={<AdminDashboardPage />} />
              <Route path="/login" element={<AdminDashboardPage />} />
              <Route path="/admin" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </ActionFeedbackProvider>
      </ThemeProvider>
    </AdminErrorBoundary>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AdminPortalApp />
  </React.StrictMode>
);
