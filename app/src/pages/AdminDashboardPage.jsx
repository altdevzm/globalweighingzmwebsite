import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiRequest, formatZMW } from '../services/api';
import { useTheme } from '../context/ThemeContext';
import { useActionFeedback } from '../context/ActionFeedbackContext';
import { IconSun, IconMoon, IconSearch, IconClose } from '../components/Icons';
import CategoryPie3D from '../components/CategoryPie3D';
import MinioImageUploader from '../components/MinioImageUploader';
import AdminSeoWorkspace from '../components/AdminSeoWorkspace';
import {
  AdminForgotPasswordBox,
  AdminSmtpSettingsPanel,
  AdminStaffPasswordModal,
  AdminAcceptInviteBox,
  AdminStaffInvitePanel,
} from '../components/AdminSmtpAndPasswordPanels';
import {
  DocumentHubModal,
  ReportActionBar,
  mapTabToReportModule,
} from '../components/DocumentTools';

const SIDEBAR_GROUPS = [
  {
    group: 'OVERVIEW',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: 'fas fa-chart-pie' }],
  },
  {
    group: 'CATALOGUE',
    items: [
      { id: 'products', label: 'Products', icon: 'fas fa-boxes' },
      { id: 'categories', label: 'Categories', icon: 'fas fa-sitemap' },
      { id: 'brands', label: 'Brands', icon: 'fas fa-award' },
      { id: 'inventory', label: 'Inventory', icon: 'fas fa-warehouse' },
      { id: 'suppliers', label: 'Suppliers', icon: 'fas fa-truck-moving' },
      { id: 'purchase-orders', label: 'Purchase Orders', icon: 'fas fa-file-invoice' },
    ],
  },
  {
    group: 'SALES',
    items: [
      { id: 'orders', label: 'Orders', icon: 'fas fa-shopping-bag' },
      { id: 'customers', label: 'Customers', icon: 'fas fa-users' },
      { id: 'payments', label: 'Payments', icon: 'fas fa-credit-card' },
      { id: 'refunds', label: 'Refunds', icon: 'fas fa-undo-alt' },
      { id: 'shipping', label: 'Shipping', icon: 'fas fa-shipping-fast' },
    ],
  },
  {
    group: 'MARKETING',
    items: [
      { id: 'banners', label: 'Banner Manager', icon: 'fas fa-images' },
      { id: 'promotions', label: 'Promotions', icon: 'fas fa-percentage' },
      { id: 'coupons', label: 'Coupons', icon: 'fas fa-ticket-alt' },
      { id: 'campaigns', label: 'Campaigns', icon: 'fas fa-bullhorn' },
      { id: 'newsletter', label: 'Newsletter', icon: 'fas fa-envelope-open-text' },
      { id: 'abandoned-carts', label: 'Abandoned Carts', icon: 'fas fa-shopping-cart' },
    ],
  },
  {
    group: 'STOREFRONT',
    items: [
      { id: 'storefront-home', label: 'Homepage', icon: 'fas fa-store' },
      { id: 'storefront-content', label: 'Website Content', icon: 'fas fa-file-alt' },
      { id: 'storefront-nav', label: 'Navigation', icon: 'fas fa-bars' },
      { id: 'reviews', label: 'Reviews', icon: 'fas fa-star' },
      { id: 'seo', label: 'SEO', icon: 'fas fa-globe' },
    ],
  },
  {
    group: 'ANALYTICS',
    items: [
      { id: 'sales-analytics', label: 'Sales Analytics', icon: 'fas fa-chart-line' },
      { id: 'product-analytics', label: 'Product Analytics', icon: 'fas fa-chart-bar' },
      { id: 'customer-analytics', label: 'Customer Analytics', icon: 'fas fa-user-chart' },
      { id: 'inventory-reports', label: 'Inventory Reports', icon: 'fas fa-clipboard-list' },
      { id: 'marketing-reports', label: 'Marketing Reports', icon: 'fas fa-bullseye' },
      { id: 'financial-reports', label: 'Financial Reports', icon: 'fas fa-coins' },
    ],
  },
  {
    group: 'ADMINISTRATION',
    items: [
      { id: 'staff', label: 'Staff', icon: 'fas fa-user-tie' },
      { id: 'roles', label: 'Roles & Permissions', icon: 'fas fa-user-shield' },
      { id: 'notifications', label: 'Notifications', icon: 'fas fa-bell' },
      { id: 'activity-logs', label: 'Activity Logs', icon: 'fas fa-history' },
      { id: 'settings', label: 'Settings', icon: 'fas fa-cog' },
    ],
  },
];

const BANNER_PLACEMENTS = [
  { id: 'homepage_hero', label: '1. Homepage Hero Banner (1920×520 px)' },
  { id: 'homepage_secondary', label: '2. Homepage Secondary Banner (1320×340 px)' },
  { id: 'homepage_strip', label: '3. Homepage Promotional Strip (1920×160 px)' },
  { id: 'category_banner', label: '4. Category Page Banner (1320×260 px)' },
  { id: 'product_banner', label: '5. Product Page Banner (800×220 px)' },
  { id: 'cart_banner', label: '6. Cart Page Promotional Banner (600×160 px)' },
  { id: 'promo_landing', label: '7. Promotional Landing Page Banner (1920×480 px)' },
  { id: 'mobile_homepage', label: '8. Mobile Homepage Banner (780×520 px)' },
];

// Tab-level RBAC permission matrix (enforced on both frontend and backend)
const TAB_PERMISSIONS = {
  dashboard: ['dashboard.view'],
  products: ['products.manage', 'inventory.manage'],
  categories: ['products.manage', 'storefront.manage'],
  brands: ['products.manage', 'storefront.manage'],
  inventory: ['inventory.manage', 'products.manage'],
  suppliers: ['suppliers.manage', 'inventory.manage'],
  'purchase-orders': ['suppliers.manage', 'inventory.manage'],
  orders: ['orders.manage', 'customers.view', 'shipping.manage'],
  customers: ['customers.manage', 'customers.view', 'orders.manage'],
  payments: ['finance.manage', 'payments.view', 'refunds.manage', 'orders.manage'],
  refunds: ['finance.manage', 'refunds.manage', 'orders.manage'],
  shipping: ['shipping.manage', 'orders.manage'],
  banners: ['banners.manage', 'marketing.manage', 'storefront.manage'],
  promotions: ['marketing.manage', 'promotions.manage'],
  coupons: ['marketing.manage', 'promotions.manage'],
  campaigns: ['marketing.manage', 'promotions.manage'],
  newsletter: ['marketing.manage'],
  'abandoned-carts': ['marketing.manage', 'orders.manage'],
  'storefront-home': ['storefront.manage', 'banners.manage'],
  'storefront-content': ['storefront.manage'],
  'storefront-nav': ['storefront.manage'],
  reviews: ['storefront.manage', 'reviews.moderate', 'marketing.manage'],
  seo: ['storefront.manage', 'marketing.manage'],
  'sales-analytics': ['reports.view', 'finance.manage'],
  'product-analytics': ['reports.view', 'products.manage'],
  'customer-analytics': ['reports.view', 'customers.manage'],
  'inventory-reports': ['reports.view', 'inventory.manage'],
  'marketing-reports': ['reports.view', 'marketing.manage', 'banners.manage'],
  'financial-reports': ['finance.manage', 'reports.view'],
  staff: ['staff.manage'],
  roles: ['staff.manage'],
  notifications: ['dashboard.view'],
  'activity-logs': ['staff.manage'],
  settings: ['staff.manage'],
};

const INACTIVITY_TIMEOUT_SECONDS = 900; // 15 minutes automatic inactivity expiration
const PUBLIC_STOREFRONT_URL =
  typeof window !== 'undefined' && !window.location.hostname.includes('localhost') && !window.location.hostname.includes('127.0.0.1')
    ? `${window.location.origin}/shop`
    : 'http://localhost:5173/shop';

export default function AdminDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { theme, toggleTheme } = useTheme();
  const { notifyAction, confirmAction } = useActionFeedback();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'dashboard');
  const [dateRangeFilter, setDateRangeFilter] = useState('Last 30 days');
  const [customStartDate, setCustomStartDate] = useState('2026-11-01');
  const [docHubState, setDocHubState] = useState({
    open: false,
    mode: 'export',
    importEntity: 'products',
  });
  const [customEndDate, setCustomEndDate] = useState('2026-11-30');
  const [overviewError, setOverviewError] = useState('');
  const [toast, setToast] = useState('');

  // Auth, 2FA & Session Inactivity State
  const [currentUser, setCurrentUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [requires2FA, setRequires2FA] = useState(false);
  const [loginForm, setLoginForm] = useState({
    email: '',
    password: '',
    otp_code: '',
  });
  const [loginError, setLoginError] = useState('');
  const [inactivityRemaining, setInactivityRemaining] = useState(INACTIVITY_TIMEOUT_SECONDS);

  // Server Data State
  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [inventoryData, setInventoryData] = useState(null);
  const [suppliersData, setSuppliersData] = useState(null);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [paymentsData, setPaymentsData] = useState(null);
  const [lipilaConfig, setLipilaConfig] = useState(null);
  const [lipilaBalance, setLipilaBalance] = useState(null);
  const [lipilaForm, setLipilaForm] = useState({
    environment: 'production',
    api_key: '',
    webhook_secret: '',
    callback_url: 'https://globalweighingzm.com/api/v1/public/webhooks/lipila',
    till_number: '488019',
  });
  const [shippingZones, setShippingZones] = useState([]);
  const [banners, setBanners] = useState([]);
  const [marketingData, setMarketingData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [staffData, setStaffData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [settingsData, setSettingsData] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filter & Search States
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [selectedBannerStudioId, setSelectedBannerStudioId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);

  const toggleGroupCollapse = (grpName) => {
    setCollapsedGroups((prev) => ({ ...prev, [grpName]: !prev[grpName] }));
  };

  // Product Editor Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  // Banner Editor & Preview State (Section 10 Core Feature)
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [bannerPreviewDevice, setBannerPreviewDevice] = useState('desktop'); // desktop, tablet, mobile
  const [bannerForm, setBannerForm] = useState({
    id: null,
    internal_name: '',
    headline: '',
    subtitle: '',
    description: '',
    cta_text: 'Shop Equipment',
    destination_url: '/shop',
    campaign_name: '',
    placement: 'homepage_hero',
    display_order: 1,
    status: 'Published',
    desktop_image: '',
    tablet_image: '',
    mobile_image: '',
    focal_point: 'center center',
    text_alignment: 'left',
    text_position: 'middle-left',
    text_color: '#FFFFFF',
    background_color: '#121315',
    overlay_color: '#0B0E14',
    overlay_opacity: 0.72,
    banner_height: '420px',
    cta_bg_color: '#F30F0F',
    cta_text_color: '#FFFFFF',
    cta_style: 'solid',
    start_at: '2026-11-01T00:00:00Z',
    end_at: '2027-03-31T23:59:59Z',
  });

  // Inventory Adjustment Form
  const [stockAdjForm, setStockAdjForm] = useState({
    product_id: '',
    warehouse_id: 1,
    destination_warehouse_id: 2,
    movement_type: 'receipt',
    quantity_change: 1,
    reason: '',
  });

  // Order Detail Drawer & Password Reset State
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const [resetPwStaffUser, setResetPwStaffUser] = useState(null);

  // Quick Create / Edit Forms for Coupons / Promotions / Staff / POs / Customers / Shipping / Refunds
  const [newCouponForm, setNewCouponForm] = useState({
    id: null,
    code: '',
    description: '',
    discount_type: 'percentage',
    discount_value: 10,
    min_order_zmw: 5000,
    usage_limit: 100,
    start_date: new Date().toISOString().slice(0, 10),
    expiry_date: '2027-06-30',
    is_active: true,
  });

  const [newStaffForm, setNewStaffForm] = useState({
    id: null,
    full_name: '',
    email: '',
    phone: '',
    password: '',
    role_id: 3,
    branch: 'Lusaka HQ',
  });

  const [newCategoryForm, setNewCategoryForm] = useState({ id: null, name: '', slug: '', description: '', image: '', is_visible: true });
  const [newBrandForm, setNewBrandForm] = useState({ id: null, name: '', country_origin: '', description: '', logo: '', is_visible: true });
  const [broadcastForm, setBroadcastForm] = useState({ subject: '', message: '' });
  const [newSupplierForm, setNewSupplierForm] = useState({
    id: null,
    name: '',
    contact_person: '',
    email: '',
    phone: '',
    country: '',
    category_supplied: '',
    lead_time_days: 7,
    status: 'Active',
  });
  const [newPOForm, setNewPOForm] = useState({
    supplier_id: '',
    warehouse_id: 1,
    product_id: '',
    qty: 1,
    expected_date: '',
    notes: '',
  });
  const [newCustomerForm, setNewCustomerForm] = useState({
    id: null,
    full_name: '',
    company_name: '',
    email: '',
    phone: '',
    city: 'Lusaka',
    tpin: '',
    customer_group: 'Corporate',
    segment: 'New',
  });
  const [newShippingZoneForm, setNewShippingZoneForm] = useState({
    id: null,
    zone_name: '',
    provinces_covered: '',
    method_name: '',
    flat_rate_zmw: 0,
    free_shipping_threshold_zmw: 0,
    estimated_days: '',
  });
  const [newCampaignForm, setNewCampaignForm] = useState({
    id: null,
    name: '',
    target_categories: '',
    discount_summary: '',
    budget_zmw: 0,
    start_date: new Date().toISOString().slice(0, 10),
    end_date: '2027-03-31',
    status: 'Active',
  });
  const [promoProductSearch, setPromoProductSearch] = useState('');
  const [newPromoForm, setNewPromoForm] = useState({
    id: null,
    name: '',
    description: '',
    promo_type: 'percentage',
    discount_value: 10,
    min_purchase_zmw: 0,
    eligible_category: 'All',
    eligible_product_ids: [],
    start_date: new Date().toISOString().slice(0, 10),
    end_date: '2027-03-31',
    status: 'Active',
  });
  const [newSubscriberForm, setNewSubscriberForm] = useState({
    id: null,
    full_name: '',
    email: '',
    company: '',
    sector: 'Mining & Industrial',
    status: 'Subscribed',
  });
  const [newRefundForm, setNewRefundForm] = useState({
    order_id: '',
    amount: '',
    reason: '',
    restock_items: true,
  });
  const [storefrontConfigForm, setStorefrontConfigForm] = useState({
    meta_title: 'Global Weighing Equipments Ltd — Industrial Weighbridges & ZABS Scales Zambia',
    meta_description: 'Leading supplier of weighbridges, industrial scales, retail POS scales, and ZABS-certified calibration services across Lusaka, Kitwe, Ndola, and Solwezi.',
    canonical_domain: 'https://www.globalweighing.co.zm',
    trust_bar_text: 'ZABS Certified Calibration • Lipila MTN/Airtel/Zamtel & Card Payments • Nationwide Zambia Delivery',
    hero_announcement: 'ZABS Certified Industrial Weighing Solutions Across All 10 Provinces',
  });
  const [settingsForm, setSettingsForm] = useState({
    store_name: 'Global Weighing Equipments Ltd',
    store_address: 'Plot 17, Chitemene Road Northmead, Lusaka',
    zra_tpin: '1002849512',
    vat_rate_percent: 16,
    tax_regime: 'VAT',
    tax_pricing_mode: 'exclusive',
  });
  const [customerSegmentFilter, setCustomerSegmentFilter] = useState('all');
  const [orderHubFilter, setOrderHubFilter] = useState('all');
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [replyingReviewId, setReplyingReviewId] = useState(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [reviewStatusFilter, setReviewStatusFilter] = useState('all');

  const showNotice = (msg, category = '') => {
    setToast(msg);
    notifyAction(msg, category);
    setTimeout(() => setToast(''), 4000);
  };

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t) setActiveTab(t);
  }, [searchParams]);

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    setSearchTerm('');
    setStatusFilter('all');
    setSearchParams({ tab: tabId });
  };

  const hasTabPermission = useCallback(
    (tabId, userObj = currentUser) => {
      if (!userObj) return false;
      const perms = userObj.permissions || [];
      if (perms.includes('*')) return true;
      const reqs = TAB_PERMISSIONS[tabId] || ['dashboard.view'];
      return reqs.some((r) => perms.includes(r));
    },
    [currentUser]
  );

  // Enforce noindex, nofollow, noarchive meta robots tags on all admin views
  useEffect(() => {
    document.title = 'GWE Enterprise Admin Portal — Private Access Only';
    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.setAttribute('name', 'robots');
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.setAttribute('content', 'noindex, nofollow, noarchive, nosnippet, noimageindex');

    let googlebotMeta = document.querySelector('meta[name="googlebot"]');
    if (!googlebotMeta) {
      googlebotMeta = document.createElement('meta');
      googlebotMeta.setAttribute('name', 'googlebot');
      document.head.appendChild(googlebotMeta);
    }
    googlebotMeta.setAttribute('content', 'noindex, nofollow, noarchive, nosnippet');
  }, []);

  const loadAllAdminData = useCallback(async () => {
    const pendingInvite = new URLSearchParams(window.location.search).get('invite');
    if (pendingInvite) {
      localStorage.removeItem('gw_admin_token');
      localStorage.removeItem('gw_admin_refresh_token');
      setCurrentUser(null);
      setAuthChecked(true);
      setLoading(false);
      return;
    }
    const token = localStorage.getItem('gw_admin_token');
    if (!token) {
      setCurrentUser(null);
      setAuthChecked(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const meRes = await apiRequest('/auth/me');
      setCurrentUser(meRes);
      setAuthChecked(true);

      const safeGet = (path, fallback) => apiRequest(path).catch(() => fallback);
      const [
        ovRes,
        prodRes,
        catRes,
        brandRes,
        invRes,
        supRes,
        ordRes,
        custRes,
        payRes,
        shipRes,
        banRes,
        mktRes,
        revRes,
        stfRes,
        notRes,
        setRes,
        lipCfgRes,
        lipBalRes,
      ] = await Promise.all([
        safeGet('/dashboard/overview', null),
        safeGet('/products', { items: [] }),
        safeGet('/categories', []),
        safeGet('/brands', []),
        safeGet('/inventory', null),
        safeGet('/suppliers', null),
        safeGet('/orders', { items: [] }),
        safeGet('/customers', { items: [] }),
        safeGet('/payments', null),
        safeGet('/shipping/zones', []),
        safeGet('/banners', { items: [] }),
        safeGet('/marketing', null),
        safeGet('/reviews', []),
        safeGet('/staff', null),
        safeGet('/notifications', []),
        safeGet('/settings', null),
        safeGet('/lipila/config', null),
        safeGet('/lipila/balance', null),
      ]);
      setOverview(ovRes);
      setProducts(prodRes?.items || []);
      setCategories(catRes || []);
      setBrands(brandRes || []);
      setInventoryData(invRes);
      setSuppliersData(supRes);
      setOrders(ordRes?.items || []);
      setCustomers(custRes?.items || []);
      setPaymentsData(payRes);
      setShippingZones(shipRes || []);
      setBanners(banRes?.items || []);
      setMarketingData(mktRes);
      setReviews(revRes || []);
      setStaffData(stfRes);
      setNotifications(notRes || []);
      setSettingsData(setRes);
      if (setRes?.settings) {
        const savedSeo = setRes.settings.seo || {};
        const savedContent = setRes.settings.storefront_content || {};
        const savedGen = setRes.settings.general || {};
        const defaultTax = (setRes.tax_rates || []).find((t) => t.is_default) || (setRes.tax_rates || [])[0];
        setStorefrontConfigForm((prev) => ({
          ...prev,
          meta_title: savedSeo.meta_title || prev.meta_title,
          meta_description: savedSeo.meta_description || prev.meta_description,
          canonical_domain: savedSeo.canonical_domain || prev.canonical_domain,
          hero_announcement: savedContent.hero_announcement || prev.hero_announcement,
          trust_bar_text: savedContent.trust_bar_text || prev.trust_bar_text,
        }));
        const savedTaxCfg = setRes.settings?.tax_config || {};
        setSettingsForm((prev) => ({
          ...prev,
          store_name: savedGen.store_name || prev.store_name,
          store_address: savedGen.store_address || prev.store_address,
          zra_tpin: savedGen.zra_tpin || prev.zra_tpin,
          vat_rate_percent: defaultTax?.rate_percent ?? prev.vat_rate_percent,
          tax_regime: savedTaxCfg.tax_regime || prev.tax_regime || 'VAT',
          tax_pricing_mode: savedTaxCfg.tax_pricing_mode || (defaultTax?.tax_inclusive ? 'inclusive' : 'exclusive'),
        }));
      }
      if (lipCfgRes) {
        setLipilaConfig(lipCfgRes);
        setLipilaForm((prev) => ({
          ...prev,
          environment: lipCfgRes.environment || 'sandbox',
          callback_url: lipCfgRes.callback_url || prev.callback_url,
          till_number: lipCfgRes.till_number || prev.till_number,
        }));
      }
      if (lipBalRes) setLipilaBalance(lipBalRes);
    } catch (err) {
      console.warn('Admin session unauthenticated or expired:', err.message);
      localStorage.removeItem('gw_admin_token');
      setCurrentUser(null);
      setAuthChecked(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllAdminData();
  }, [loadAllAdminData]);

  // Live Notification & Dashboard Auto-Refresh (polls every 10s when tab is active)
  const lastSeenNotifIdRef = useRef(0);
  useEffect(() => {
    if (!currentUser) return undefined;
    const maxExisting = notifications.reduce((mx, n) => Math.max(mx, Number(n.id || 0)), 0);
    if (maxExisting > lastSeenNotifIdRef.current) {
      lastSeenNotifIdRef.current = maxExisting;
    }

    const poll = async () => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      try {
        const latest = await apiRequest('/notifications');
        if (!Array.isArray(latest)) return;
        setNotifications(latest);
        const newestId = latest.reduce((mx, n) => Math.max(mx, Number(n.id || 0)), 0);
        if (lastSeenNotifIdRef.current > 0 && newestId > lastSeenNotifIdRef.current) {
          const fresh = latest.filter((n) => Number(n.id || 0) > lastSeenNotifIdRef.current);
          lastSeenNotifIdRef.current = newestId;
          const top = fresh[0];
          if (top) {
            notifyAction({
              title: top.title || 'New Storefront Activity',
              message: top.message || 'Dashboard updated automatically.',
              category: top.category === 'payment' || top.category === 'order' ? 'created' : 'info',
            });
          }
          loadAllAdminData();
        } else if (lastSeenNotifIdRef.current === 0 && newestId > 0) {
          lastSeenNotifIdRef.current = newestId;
        }
      } catch {
        // Ignore transient poll errors
      }
    };

    const timer = setInterval(poll, 10000);
    return () => clearInterval(timer);
  }, [currentUser, notifications, notifyAction, loadAllAdminData]);

  const buildOverviewPath = useCallback(() => {
    const map = {
      Today: 'today',
      Yesterday: 'yesterday',
      'Last 7 days': '7d',
      'Last 30 days': '30d',
      'Last 90 days': '90d',
      'This month': 'this_month',
      'Last month': 'last_month',
      'This year': 'this_year',
      'Custom range': 'custom',
    };
    const r = map[dateRangeFilter] || '30d';
    if (r === 'custom') {
      return `/dashboard/overview?range=custom&start_date=${encodeURIComponent(customStartDate)}&end_date=${encodeURIComponent(customEndDate)}`;
    }
    return `/dashboard/overview?range=${r}`;
  }, [dateRangeFilter, customStartDate, customEndDate]);

  const fetchOverview = useCallback(async () => {
    if (!localStorage.getItem('gw_admin_token')) return;
    try {
      setOverviewError('');
      const ov = await apiRequest(buildOverviewPath());
      setOverview(ov);
    } catch (err) {
      setOverviewError(err.message || 'Failed to load dashboard analytics');
    }
  }, [buildOverviewPath]);

  useEffect(() => {
    if (currentUser) {
      fetchOverview();
    }
  }, [currentUser, fetchOverview]);

  const handleLogout = useCallback(
    async (reasonMsg = 'Signed out of Enterprise Admin Portal') => {
      try {
        await apiRequest('/auth/logout', { method: 'POST' });
      } catch {
        // ignore if already expired
      }
      localStorage.removeItem('gw_admin_token');
      setCurrentUser(null);
      setOverview(null);
      setRequires2FA(false);
      setLoginModalOpen(false);
      if (reasonMsg) setLoginError(reasonMsg);
    },
    []
  );

  // Automatic Session Expiration After Inactivity
  useEffect(() => {
    if (!currentUser) return undefined;
    setInactivityRemaining(INACTIVITY_TIMEOUT_SECONDS);

    const resetTimer = () => {
      setInactivityRemaining(INACTIVITY_TIMEOUT_SECONDS);
    };
    const events = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    const interval = setInterval(() => {
      setInactivityRemaining((prev) => {
        if (prev <= 1) {
          handleLogout('Session automatically expired after 15 minutes of inactivity.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      clearInterval(interval);
    };
  }, [currentUser, handleLogout]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      });
      if (res.requires_2fa) {
        setRequires2FA(true);
        showNotice('Enter your 6-digit Two-Factor Authentication (2FA) code');
        return;
      }
      localStorage.setItem('gw_admin_token', res.access_token);
      setCurrentUser(res.user);
      setRequires2FA(false);
      setLoginForm((prev) => ({ ...prev, otp_code: '' }));
      setLoginModalOpen(false);
      showNotice(`Signed in as ${res.user.full_name} (${res.user.role_name})`);
      loadAllAdminData();
    } catch (err) {
      setLoginError(err.message);
    }
  };

  const handleToggle2FA = async () => {
    if (!currentUser) return;
    try {
      const nextState = !currentUser.two_factor_enabled;
      const res = await apiRequest('/auth/2fa/toggle', {
        method: 'POST',
        body: JSON.stringify({ enabled: nextState }),
      });
      setCurrentUser((prev) => ({ ...prev, two_factor_enabled: res.two_factor_enabled }));
      showNotice(res.message);
    } catch (err) {
      showNotice(`2FA Error: ${err.message}`);
    }
  };

  // Image file uploader (Base64 -> /api/v1/uploads)
  const handleImageFileUpload = async (e, targetField) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiRequest('/uploads', {
          method: 'POST',
          body: JSON.stringify({
            filename: file.name,
            data_url: reader.result,
          }),
        });
        if (targetField.startsWith('banner.')) {
          const key = targetField.replace('banner.', '');
          setBannerForm((prev) => ({ ...prev, [key]: res.url }));
        } else if (targetField === 'product.main_image') {
          setEditingProduct((prev) => ({ ...prev, main_image: res.url }));
        }
        showNotice(`Uploaded ${file.name} (${Math.round(res.size_bytes / 1024)} KB)`);
      } catch (err) {
        showNotice(`Upload Error: ${err.message}`);
      }
    };
    reader.readAsDataURL(file);
  };

  // Save Product (Create or Edit)
  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      if (editingProduct.id) {
        await apiRequest(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(editingProduct),
        });
        showNotice(`Updated product ${editingProduct.name}`);
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: JSON.stringify(editingProduct),
        });
        showNotice(`Created product ${editingProduct.name}`);
      }
      setProductModalOpen(false);
      loadAllAdminData();
    } catch (err) {
      showNotice(`Error: ${err.message}`);
    }
  };

  // Save Banner (Create or Edit)
  const handleSaveBanner = async (e) => {
    e.preventDefault();
    try {
      if (bannerForm.id) {
        await apiRequest(`/banners/${bannerForm.id}`, {
          method: 'PUT',
          body: JSON.stringify(bannerForm),
        });
        showNotice(`Updated banner "${bannerForm.internal_name}"`);
      } else {
        await apiRequest('/banners', {
          method: 'POST',
          body: JSON.stringify(bannerForm),
        });
        showNotice(`Created & published banner "${bannerForm.internal_name}"`);
      }
      setBannerModalOpen(false);
      loadAllAdminData();
    } catch (err) {
      showNotice(`Banner Error: ${err.message}`);
    }
  };

  const handleBannerAction = async (bannerId, action) => {
    if (action === 'delete' && !await confirmAction('Delete this promotional banner permanently?')) {
      return;
    }
    try {
      if (action === 'delete') {
        await apiRequest(`/banners/${bannerId}`, { method: 'DELETE' });
        showNotice('Banner deleted');
      } else {
        await apiRequest(`/banners/${bannerId}/${action}`, { method: 'POST' });
        showNotice(`Banner action '${action}' completed`);
      }
      loadAllAdminData();
    } catch (err) {
      showNotice(`Error: ${err.message}`);
    }
  };

  const handleStockAdjustment = async (e) => {
    e.preventDefault();
    try {
      const qty =
        stockAdjForm.movement_type === 'deduction'
          ? -Math.abs(Number(stockAdjForm.quantity_change))
          : Number(stockAdjForm.quantity_change);
      await apiRequest('/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({ ...stockAdjForm, quantity_change: qty }),
      });
      showNotice('Stock movement recorded in audited ledger');
      loadAllAdminData();
    } catch (err) {
      showNotice(`Error: ${err.message}`);
    }
  };

  const handleUpdateOrderStatus = async (orderId, payload) => {
    try {
      const updated = await apiRequest(`/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setSelectedOrder(updated);
      showNotice(`Order ${updated.order_number} updated`);
      loadAllAdminData();
    } catch (err) {
      showNotice(`Error: ${err.message}`);
    }
  };

  const handleExportCSV = (filename, rows) => {
    if (!rows || !rows.length) return;
    const headers = Object.keys(rows[0]);
    const csv = [
      headers.join(','),
      ...rows.map((r) =>
        headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showNotice(`Exported ${filename}`);
  };

  const unreadNotifCount = notifications.filter((n) => !n.is_read).length;
  const kpis = overview?.kpis || {};
  const inactivityMins = Math.floor(inactivityRemaining / 60);
  const inactivitySecs = String(inactivityRemaining % 60).padStart(2, '0');
  const currentTabPermitted = hasTabPermission(activeTab);

  // =========================================================================
  // MANDATORY AUTHENTICATION GATE — Unauthenticated users must sign in first
  // =========================================================================
  if (!authChecked && localStorage.getItem('gw_admin_token')) {
    return (
      <div
        className={`gwe-admin-login-screen ${
          theme === 'dark' ? 'is-dark gwe-admin-dark' : 'gwe-admin-light'
        }`}
      >
        <div className="gwe-admin-login-box text-center">
          <h4 className="mb-2">Verifying Administrator Session...</h4>
          <p className="small text-muted mb-0">Global Weighing Equipments Ltd — Private Admin Portal</p>
        </div>
      </div>
    );
  }

  if (!currentUser || searchParams.get('invite')) {
    return (
      <div
        className={`gwe-admin-login-screen ${
          theme === 'dark' ? 'is-dark gwe-admin-dark' : 'gwe-admin-light'
        }`}
      >
        <div className="gwe-admin-login-box">
          <div className="gwe-admin-login-brand">
            <img src="/assets/img/logo100-1.png" alt="Global Weighing Equipments Ltd" />
            <div>
              <span>PRIVATE ENTERPRISE PORTAL • NOINDEX</span>
              <h2>Admin &amp; Staff Authentication</h2>
            </div>
          </div>

          {searchParams.get('invite') ? (
            <AdminAcceptInviteBox
              inviteToken={searchParams.get('invite')}
              apiRequest={apiRequest}
              onAccepted={(res) => {
                if (res?.token) localStorage.setItem('gw_admin_token', res.token);
                if (res?.refresh_token) localStorage.setItem('gw_admin_refresh_token', res.refresh_token);
                const next = new URLSearchParams(searchParams);
                next.delete('invite');
                setSearchParams(next, { replace: true });
                if (res?.user) setCurrentUser(res.user);
                loadAllAdminData();
              }}
              onBackToLogin={() => {
                const next = new URLSearchParams(searchParams);
                next.delete('invite');
                setSearchParams(next, { replace: true });
              }}
            />
          ) : forgotPasswordMode ? (
            <AdminForgotPasswordBox
              apiRequest={apiRequest}
              onBackToLogin={() => setForgotPasswordMode(false)}
            />
          ) : (
            <>
              <p className="small text-muted mb-3">
                Restricted to authorized Global Weighing Equipments Ltd administrators and staff. All login attempts and operations are recorded in the security audit ledger.
              </p>

              {loginError && <div className="alert alert-danger py-2 small">{loginError}</div>}

              <form onSubmit={handleLogin}>
                <div className="gwe-admin-field">
                  <label>Authorized Staff Email</label>
                  <input
                    type="email"
                    required
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    placeholder="admin@globalweighing.co.zm"
                  />
                </div>

                <div className="gwe-admin-field">
                  <div className="d-flex justify-content-between align-items-center">
                    <label className="mb-0">Password</label>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-decoration-none"
                      onClick={() => setForgotPasswordMode(true)}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    placeholder="Enter your password"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  />
                </div>

                {requires2FA && (
                  <div className="gwe-admin-field">
                    <label>Two-Factor Authentication (2FA) Code</label>
                    <input
                      type="text"
                      required
                      maxLength={8}
                      placeholder="Enter 6-digit TOTP or recovery code"
                      value={loginForm.otp_code}
                      onChange={(e) => setLoginForm({ ...loginForm, otp_code: e.target.value })}
                    />
                  </div>
                )}

                <button type="submit" className="gwe-solid-btn primary w-100 mt-2">
                  <i className="fas fa-lock me-2"></i>
                  <span>{requires2FA ? 'Verify 2FA & Enter Admin Portal' : 'Sign In to Admin Portal'}</span>
                </button>
              </form>
            </>
          )}

          <div className="gwe-admin-login-footer">
            <a href={PUBLIC_STOREFRONT_URL}>
              <i className="fas fa-store me-1"></i> Public Storefront
            </a>
            <button type="button" className="gwe-action-btn" onClick={toggleTheme}>
              {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`gwe-admin-shell ${
        theme === 'dark' ? 'is-dark gwe-admin-dark' : 'gwe-admin-light'
      }`}
    >
      {/* MOBILE OFF-CANVAS SIDEBAR BACKDROP */}
      {mobileSidebarOpen && (
        <div
          className="gwe-admin-mobile-backdrop"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* COLLAPSIBLE ENTERPRISE SIDEBAR (Off-Canvas Drawer on Mobile/Tablet) */}
      <aside
        className={`gwe-admin-sidebar ${sidebarCollapsed ? 'is-collapsed' : ''} ${
          mobileSidebarOpen ? 'is-mobile-open' : ''
        }`}
      >
        <div className="gwe-admin-brand gwe-sidebar-header">
          <a href="#top" className="gwe-admin-logo-link gwe-sidebar-brand">
            <span className="gwe-admin-brand-mark gwe-sidebar-logo-mark">GWE</span>
            {!sidebarCollapsed && (
              <div className="gwe-admin-brand-text gwe-sidebar-brand-text">
                <strong>GLOBAL WEIGHING</strong>
                <span>PRIVATE ADMIN PORTAL</span>
              </div>
            )}
          </a>
          <button
            type="button"
            className="gwe-sidebar-collapse-btn gwe-collapse-btn"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label="Toggle sidebar"
          >
            <i className={`fas ${sidebarCollapsed ? 'fa-indent' : 'fa-outdent'}`}></i>
          </button>
        </div>

        <nav className="gwe-admin-nav gwe-sidebar-nav">
          {SIDEBAR_GROUPS.map((grp) => {
            const isGroupCollapsed = Boolean(collapsedGroups[grp.group]);
            return (
              <div className="gwe-nav-group" key={grp.group}>
                {!sidebarCollapsed && (
                  <button
                    type="button"
                    className="gwe-nav-group-header"
                    onClick={() => toggleGroupCollapse(grp.group)}
                  >
                    <span>{grp.group}</span>
                    <i
                      className={`fas fa-chevron-${isGroupCollapsed ? 'right' : 'down'}`}
                      style={{ fontSize: '9px' }}
                    ></i>
                  </button>
                )}
                {!isGroupCollapsed && (
                  <ul>
                    {grp.items.map((item) => {
                      const active = activeTab === item.id;
                      const permitted = hasTabPermission(item.id);
                      const badgeCount =
                        item.id === 'notifications'
                          ? unreadNotifCount
                          : item.id === 'orders'
                          ? kpis.pending_orders || 0
                          : item.id === 'inventory'
                          ? kpis.low_stock_products || 0
                          : item.id === 'banners'
                          ? kpis.active_banners || 0
                          : 0;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            className={`gwe-nav-item ${active ? 'is-selected is-active' : ''}`}
                            onClick={() => {
                              selectTab(item.id);
                              setCurrentPage(1);
                              setMobileSidebarOpen(false);
                            }}
                            title={
                              permitted
                                ? item.label
                                : `${item.label} (Restricted for ${currentUser?.role_name})`
                            }
                          >
                            <i className={item.icon}></i>
                            {!sidebarCollapsed && <span>{item.label}</span>}
                            {!sidebarCollapsed && !permitted && (
                              <i
                                className="fas fa-lock ms-auto opacity-50"
                                style={{ fontSize: '11px' }}
                              ></i>
                            )}
                            {!sidebarCollapsed && permitted && badgeCount > 0 && (
                              <span className="gwe-nav-badge">{badgeCount}</span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </nav>

        {!sidebarCollapsed && (
          <div className="gwe-sidebar-footer">
            <div className="gwe-sidebar-profile-card">
              <div className="gwe-sidebar-avatar">
                {(currentUser?.full_name || 'SA')
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="gwe-sidebar-profile-info">
                <strong>{currentUser?.full_name || 'Administrator'}</strong>
                <small>{currentUser?.email || ''}</small>
              </div>
            </div>
            <div className="d-flex gap-1">
              <a
                href={PUBLIC_STOREFRONT_URL}
                target="_blank"
                rel="noreferrer"
                className="gwe-sidebar-store-btn gwe-sidebar-link flex-fill"
              >
                <i className="fas fa-store"></i>
                <span>Storefront</span>
              </a>
              <button
                type="button"
                className="gwe-sidebar-logout flex-fill"
                onClick={() => handleLogout('Signed out of Enterprise Admin Portal')}
              >
                <i className="fas fa-sign-out-alt"></i>
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </aside>

      {/* MAIN ADMINISTRATION WORKSPACE */}
      <div className="gwe-admin-main">
        {/* Top Enterprise Header Bar (Nexadash & Shodai Inspired) */}
        <header className="gwe-admin-topbar">
          <div className="gwe-topbar-left">
            <button
              type="button"
              className="gwe-admin-mobile-menu-btn"
              onClick={() => setMobileSidebarOpen((o) => !o)}
              aria-label="Open navigation menu"
            >
              <i className={`fas ${mobileSidebarOpen ? 'fa-times' : 'fa-bars'}`}></i>
            </button>
            <div>
              <div className="gwe-breadcrumb-trail">
                <span>
                  {SIDEBAR_GROUPS.find((g) => g.items.some((i) => i.id === activeTab))?.group ||
                    'OVERVIEW'}
                </span>
                <span>/</span>
                <span className="active">
                  {SIDEBAR_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label ||
                    'Dashboard'}
                </span>
              </div>
              <h2 className="gwe-page-heading gwe-topbar-title">
                {SIDEBAR_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label ||
                  'Enterprise Dashboard'}
              </h2>
            </div>

            <div className="gwe-global-search-wrap">
              <i className="fas fa-search"></i>
              <input
                type="text"
                className="gwe-global-search-input"
                placeholder="Search products, orders, banners, SKUs..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <span className="gwe-kbd-badge">⌘K</span>
            </div>
          </div>

          <div className="gwe-topbar-right">
            <div className="gwe-avatar-stack" title="Active Staff Accounts">
              {(staffData?.staff || [])
                .filter((u) => u.is_active)
                .slice(0, 3)
                .map((u) => {
                  const initials = (u.full_name || 'ST')
                    .split(' ')
                    .filter(Boolean)
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase();
                  return (
                    <span
                      key={u.id}
                      className="gwe-avatar-stack-item"
                      title={`${u.full_name} (${u.role_name} — ${u.branch})`}
                      style={{ cursor: 'pointer' }}
                      onClick={() => selectTab('staff')}
                    >
                      {initials}
                    </span>
                  );
                })}
              <span
                className="gwe-avatar-stack-item is-add"
                onClick={() => selectTab('staff')}
                title="Manage Staff Accounts"
              >
                +
              </span>
            </div>

            <select
              className="gwe-flat-select gwe-date-select"
              value={dateRangeFilter}
              onChange={(e) => setDateRangeFilter(e.target.value)}
              aria-label="Date range filter"
            >
              <option>Today</option>
              <option>Yesterday</option>
              <option>Last 7 days</option>
              <option>Last 30 days</option>
              <option>Last 90 days</option>
              <option>This month</option>
              <option>Last month</option>
              <option>This year</option>
              <option>Custom range</option>
            </select>
            {dateRangeFilter === 'Custom range' && (
              <div className="d-flex align-items-center gap-1">
                <input
                  type="date"
                  className="gwe-flat-input"
                  style={{ padding: '4px 6px', fontSize: '12px' }}
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                />
                <input
                  type="date"
                  className="gwe-flat-input"
                  style={{ padding: '4px 6px', fontSize: '12px' }}
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                />
              </div>
            )}

            <button
              type="button"
              className="gwe-topbar-btn gwe-action-btn gwe-hide-mobile"
              onClick={handleToggle2FA}
              title={`Session expires in ${inactivityMins}:${inactivitySecs} • Click to toggle 2FA`}
            >
              <i className="fas fa-shield-alt text-danger"></i>
              <span>
                2FA {currentUser?.two_factor_enabled ? 'ON' : 'OFF'} • {inactivityMins}:
                {inactivitySecs}
              </span>
            </button>

            <button
              type="button"
              className="gwe-topbar-btn gwe-action-btn"
              onClick={() => selectTab('notifications')}
              title="Notifications"
            >
              <i className="fas fa-bell"></i>
              {unreadNotifCount > 0 && (
                <span className="gwe-notif-dot text-danger fw-bold">({unreadNotifCount})</span>
              )}
            </button>

            <button
              type="button"
              className="gwe-topbar-btn gwe-action-btn"
              onClick={toggleTheme}
              title="Switch Light / Dark Theme"
            >
              {theme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />}
              <span className="gwe-hide-mobile">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            <button
              type="button"
              className="gwe-user-chip gwe-action-btn gwe-hide-mobile"
              onClick={() => setLoginModalOpen(true)}
              title="Switch Staff Role"
            >
              <i className="fas fa-user-check text-danger"></i>
              <span>{currentUser?.role_name}</span>
            </button>

            <button
              type="button"
              className="gwe-solid-btn is-dark"
              onClick={() =>
                setDocHubState({
                  open: true,
                  mode: 'export',
                  importEntity:
                    activeTab === 'customers'
                      ? 'customers'
                      : activeTab === 'inventory' || activeTab === 'inventory-reports'
                      ? 'inventory'
                      : 'products',
                })
              }
              title="Export (PDF, Excel, CSV, JSON), Print, Save & Import"
            >
              <i className="fas fa-file-export"></i>
              <span className="gwe-hide-mobile">Export / Docs</span>
            </button>
          </div>
        </header>

        {toast && (
          <div className="gwe-toast-banner">
            <span>
              <i className="fas fa-check-circle me-2"></i>
              {toast}
            </span>
            <button type="button" className="gwe-action-btn" onClick={() => setToast('')}>
              <IconClose size={14} />
            </button>
          </div>
        )}

        <DocumentHubModal
          open={docHubState.open}
          onClose={() => setDocHubState((s) => ({ ...s, open: false }))}
          activeTab={activeTab}
          dateRange={dateRangeFilter}
          customStartDate={customStartDate}
          customEndDate={customEndDate}
          initialMode={docHubState.mode}
          initialImportEntity={docHubState.importEntity}
          onNotice={showNotice}
          onImportComplete={() => loadAllData && loadAllData()}
        />

        <main className="gwe-admin-content">
          {!loading && currentTabPermitted && [
            'dashboard',
            'products',
            'inventory',
            'inventory-reports',
            'orders',
            'customers',
            'payments',
            'refunds',
            'suppliers',
            'purchase-orders',
            'sales-analytics',
            'product-analytics',
            'customer-analytics',
            'financial-reports',
            'activity-logs',
          ].includes(activeTab) && (
            <div className="gwe-panel mb-3 py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="small text-muted">
                <i className="fas fa-file-signature text-danger me-2"></i>
                <strong>Document Actions</strong> ({dateRangeFilter}) — Branded PDF, Excel, CSV, Clean A4 Print &amp; Saved Reports
              </div>
              <ReportActionBar
                module={mapTabToReportModule(activeTab)}
                range={dateRangeFilter}
                startDate={customStartDate}
                endDate={customEndDate}
                onNotice={showNotice}
                importEntity={
                  ['products', 'customers', 'inventory', 'inventory-reports'].includes(activeTab)
                    ? activeTab === 'inventory-reports'
                      ? 'inventory'
                      : activeTab
                    : null
                }
                onOpenImport={(ent) =>
                  setDocHubState({ open: true, mode: 'import', importEntity: ent })
                }
              />
            </div>
          )}
          {loading ? (
            <div className="gwe-panel p-5 text-center">
              <h4>Loading Enterprise Management Platform...</h4>
            </div>
          ) : !currentTabPermitted ? (
            <div className="gwe-panel p-5">
              <span className="gwe-status-tag cancelled mb-2">403 FORBIDDEN — RBAC POLICY</span>
              <h3 className="mt-2">Insufficient Role Permissions</h3>
              <p className="text-muted">
                Your current staff role (<strong>{currentUser?.role_name}</strong>) does not have authorization to access the{' '}
                <strong>
                  {SIDEBAR_GROUPS.flatMap((g) => g.items).find((i) => i.id === activeTab)?.label ||
                    activeTab}
                </strong>{' '}
                module.
              </p>
              <div className="gwe-subpanel mb-3">
                <div>
                  <strong>Required Permission:</strong>{' '}
                  <code>{(TAB_PERMISSIONS[activeTab] || []).join(' OR ')}</code>
                </div>
                <div className="mt-1">
                  <strong>Your Granted Permissions:</strong>{' '}
                  <code>{(currentUser?.permissions || []).join(', ')}</code>
                </div>
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="gwe-solid-btn primary"
                  onClick={() => selectTab('dashboard')}
                >
                  Return to Overview Dashboard
                </button>
                <button
                  type="button"
                  className="gwe-solid-btn secondary"
                  onClick={() => setLoginModalOpen(true)}
                >
                  Switch Staff Role Account
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* ============================================================
                  1. OVERVIEW DASHBOARD (Nexadash & Purely Inspired BI Workspace)
                  ============================================================ */}
              {activeTab === 'dashboard' && (
                <div>
                  {overviewError && (
                    <div className="gwe-panel mb-3 p-3 border-danger d-flex align-items-center justify-content-between">
                      <span className="text-danger small fw-bold">
                        <i className="fas fa-exclamation-triangle me-2"></i>
                        Analytics Error: {overviewError}
                      </span>
                      <button
                        type="button"
                        className="gwe-solid-btn is-primary"
                        onClick={fetchOverview}
                      >
                        Retry
                      </button>
                    </div>
                  )}
                  {/* Row 1: 4 Primary Executive KPI Cards (Purely Dark Hero Card + Nexadash KPI Tiles) */}
                  <div className="gwe-kpi-grid">
                    <div className="gwe-kpi-tile is-hero-dark">
                      <div className="gwe-kpi-top-row">
                        <span className="gwe-kpi-label">
                          <i className="fas fa-coins"></i> TOTAL REVENUE (GROSS)
                        </span>
                        <span className="gwe-kpi-corner-arrow">↗</span>
                      </div>
                      <strong className="gwe-kpi-value">
                        {formatZMW(kpis.total_revenue_zmw)}
                      </strong>
                      <div className="gwe-kpi-bottom-row">
                        <span
                          className={`gwe-trend-pill ${
                            (kpis.revenue_change_pct || 0) >= 0 ? 'up' : 'down'
                          }`}
                        >
                          {(kpis.revenue_change_pct || 0) >= 0 ? '↗ +' : '↘ '}
                          {kpis.revenue_change_pct || 0}% vs prior
                        </span>
                        <span className="gwe-kpi-delta" style={{ color: '#cbd5e1' }}>
                          Net: {formatZMW(kpis.net_revenue_zmw)}
                        </span>
                      </div>
                    </div>

                    <div
                      className="gwe-kpi-tile is-clickable"
                      onClick={() => selectTab('orders')}
                    >
                      <div className="gwe-kpi-top-row">
                        <span className="gwe-kpi-label">
                          <i className="fas fa-shopping-bag"></i> TOTAL ORDERS
                        </span>
                        <span className="gwe-kpi-corner-arrow">↗</span>
                      </div>
                      <strong className="gwe-kpi-value">
                        {kpis.total_orders || 0}{' '}
                        <span style={{ fontSize: '13px', fontWeight: 600 }} className="text-muted">
                          Orders
                        </span>
                      </strong>
                      <div className="gwe-kpi-bottom-row">
                        <span
                          className={`gwe-trend-pill ${
                            (kpis.orders_change_pct || 0) >= 0 ? 'up' : 'down'
                          }`}
                        >
                          {(kpis.orders_change_pct || 0) >= 0 ? '↗ +' : '↘ '}
                          {kpis.orders_change_pct || 0}% vs prior
                        </span>
                        <span className="gwe-kpi-delta">
                          {kpis.pending_orders || 0} pending • {kpis.delivered_orders ?? kpis.completed_orders ?? 0} delivered • {kpis.cancelled_orders || 0} cancelled
                        </span>
                      </div>
                    </div>

                    <div
                      className="gwe-kpi-tile is-clickable"
                      onClick={() => selectTab('customers')}
                    >
                      <div className="gwe-kpi-top-row">
                        <span className="gwe-kpi-label">
                          <i className="fas fa-users"></i> TOTAL CUSTOMERS
                        </span>
                        <span className="gwe-kpi-corner-arrow">↗</span>
                      </div>
                      <strong className="gwe-kpi-value">
                        {kpis.total_customers || 0}{' '}
                        <span style={{ fontSize: '13px', fontWeight: 600 }} className="text-muted">
                          Accounts
                        </span>
                      </strong>
                      <div className="gwe-kpi-bottom-row">
                        <span className="gwe-trend-pill up">+{kpis.new_customers || 0} New</span>
                        <span className="gwe-kpi-delta">
                          {kpis.returning_customers || 0} Returning B2B
                        </span>
                      </div>
                    </div>

                    <div className="gwe-kpi-tile">
                      <div className="gwe-kpi-top-row">
                        <span className="gwe-kpi-label">
                          <i className="fas fa-chart-line"></i> AVERAGE ORDER VALUE
                        </span>
                        <span className="gwe-kpi-corner-arrow">↗</span>
                      </div>
                      <strong className="gwe-kpi-value">
                        {formatZMW(kpis.average_order_value_zmw)}
                      </strong>
                      <div className="gwe-kpi-bottom-row">
                        <span className="gwe-trend-pill up">
                          {kpis.conversion_rate_percent || 0}% Paid Rate
                        </span>
                        <span className="gwe-kpi-delta">
                          {kpis.active_banners || 0} Published Banners
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Secondary Operational Strip */}
                  <div className="gwe-kpi-grid-secondary">
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">NET REVENUE (EXCL. VAT &amp; REFUNDS)</span>
                      <strong className="gwe-kpi-value" style={{ fontSize: '18px' }}>
                        {formatZMW(kpis.net_revenue_zmw)}
                      </strong>
                      <span className="gwe-kpi-delta is-positive">
                        VAT Collected: {formatZMW(kpis.total_tax_zmw)}
                      </span>
                    </div>

                    <div
                      className="gwe-kpi-tile is-clickable"
                      onClick={() => selectTab('products')}
                    >
                      <span className="gwe-kpi-label">CATALOGUE &amp; STOCK HEALTH</span>
                      <strong className="gwe-kpi-value" style={{ fontSize: '18px' }}>
                        {kpis.total_products || 0} Models{' '}
                        <span className="text-danger" style={{ fontSize: '13px' }}>
                          ({kpis.low_stock_products || 0} Low • {kpis.out_of_stock_products || 0} OOS)
                        </span>
                      </strong>
                      <span className="gwe-kpi-delta">Across {categories.length || 0} Weighing Categories</span>
                    </div>

                    <div
                      className="gwe-kpi-tile is-clickable"
                      onClick={() => selectTab('orders')}
                    >
                      <span className="gwe-kpi-label">FULFILMENT PIPELINE</span>
                      <strong className="gwe-kpi-value" style={{ fontSize: '18px' }}>
                        {kpis.pending_orders || 0} Pending / {kpis.shipped_orders || 0} Shipped / {kpis.delivered_orders || 0} Delivered
                      </strong>
                      <span className="gwe-kpi-delta is-positive">
                        {kpis.cancelled_orders || 0} Cancelled in period
                      </span>
                    </div>

                    <div
                      className="gwe-kpi-tile is-clickable"
                      onClick={() => selectTab('refunds')}
                    >
                      <span className="gwe-kpi-label">REFUNDS &amp; PAID RATE</span>
                      <strong className="gwe-kpi-value" style={{ fontSize: '18px' }}>
                        {formatZMW(kpis.refunds_zmw)}
                      </strong>
                      <span className="gwe-kpi-delta">
                        {kpis.new_customers || 0} New Customers • {kpis.conversion_rate_percent || 0}% Paid
                      </span>
                    </div>
                  </div>

                  {/* Row 3: Channel / Category Performance (Left) + Revenue BI Chart with Floating Tooltip (Right) */}
                  <div className="row g-3 mb-3">
                    <div className="col-lg-4">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>
                              <i className="fas fa-chart-pie text-danger me-2"></i>
                              Channel &amp; Category Performance
                            </h5>
                            <small>Recognized revenue share ({overview?.period?.label || dateRangeFilter})</small>
                          </div>
                          <span className="gwe-kpi-corner-arrow">↗</span>
                        </div>

                        {/* True 3D Extruded Isometric SVG Donut Chart */}
                        <CategoryPie3D
                          data={overview?.charts?.sales_by_category || []}
                          totalOrders={kpis.total_orders || 0}
                        />
                      </div>
                    </div>

                    <div className="col-lg-8">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>
                              <i className="fas fa-chart-bar text-danger me-2"></i>
                              Gross vs. Net Revenue ({overview?.period?.label || dateRangeFilter})
                            </h5>
                            <small>Real database orders aggregated by period — hover any bar for breakdown</small>
                          </div>
                          <div className="d-flex align-items-center gap-1">
                            {[
                              { label: 'Week', target: 'Last 7 days' },
                              { label: 'Month', target: 'Last 30 days' },
                              { label: 'Quarter', target: 'Last 90 days' },
                              { label: 'Year', target: 'This year' },
                            ].map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                className={`gwe-action-btn ${
                                  dateRangeFilter === p.target ? 'is-primary-solid' : ''
                                }`}
                                onClick={() => setDateRangeFilter(p.target)}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="gwe-bi-chart-header-metrics">
                          <div className="d-flex align-items-center gap-2">
                            <span className="gwe-bi-hero-number">
                              {formatZMW(kpis.total_revenue_zmw)}
                            </span>
                            <span
                              className={`gwe-trend-pill ${
                                (kpis.revenue_change_pct || 0) >= 0 ? 'up' : 'down'
                              }`}
                            >
                              {(kpis.revenue_change_pct || 0) >= 0 ? '↗ +' : '↘ '}
                              {kpis.revenue_change_pct || 0}%
                            </span>
                          </div>
                          <div className="d-flex align-items-center gap-3 small">
                            <span>
                              <span
                                className="gwe-legend-dot"
                                style={{ backgroundColor: '#f30f0f' }}
                              ></span>
                              <strong>Gross Revenue</strong>
                            </span>
                            <span>
                              <span
                                className="gwe-legend-dot"
                                style={{
                                  backgroundColor:
                                    theme === 'dark' ? '#cbd5e1' : '#121315',
                                }}
                              ></span>
                              <strong>Net Sales: {formatZMW(kpis.net_revenue_zmw)}</strong>
                            </span>
                          </div>
                        </div>

                        {(() => {
                          const series = overview?.charts?.revenue_over_time || [];
                          if (series.length === 0) {
                            return (
                              <div className="text-center text-muted py-5 small">
                                No orders recorded in the selected date range ({overview?.period?.label || dateRangeFilter}).
                              </div>
                            );
                          }
                          const rawMax = Math.max(...series.map((p) => Number(p.gross_revenue || 0)), 1);
                          const maxVal = Math.ceil(rawMax * 1.15);
                          const fmtK = (v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : `${Math.round(v)}`);
                          return (
                            <div className="gwe-bar-chart-stage">
                              <div className="gwe-chart-gridlines">
                                {[1, 0.75, 0.5, 0.25].map((ratio) => (
                                  <div className="gwe-chart-gridline" key={ratio}>
                                    <span>{fmtK(maxVal * ratio)}</span>
                                  </div>
                                ))}
                              </div>

                              {series.map((pt, idx, arr) => {
                                const grossPct = Math.min(
                                  100,
                                  Math.max(pt.gross_revenue > 0 ? 8 : 2, Math.round((pt.gross_revenue / maxVal) * 100))
                                );
                                const netPct = Math.min(
                                  100,
                                  Math.max(pt.net_revenue > 0 ? 6 : 2, Math.round((pt.net_revenue / maxVal) * 100))
                                );
                                const isLatest = idx === arr.length - 1;
                                return (
                                  <div
                                    className={`gwe-bar-col ${isLatest ? 'is-highlighted' : ''}`}
                                    key={pt.period}
                                  >
                                    <div className="gwe-bar-floating-tooltip">
                                      <div>{pt.period}</div>
                                      <div>Gross: {formatZMW(pt.gross_revenue)}</div>
                                      <div style={{ color: '#4ade80' }}>
                                        Net: {formatZMW(pt.net_revenue)}
                                      </div>
                                    </div>
                                    <div className="gwe-bar-pair">
                                      <div
                                        className="gwe-bar-fill is-gross"
                                        style={{ height: `${grossPct}%` }}
                                      ></div>
                                      <div
                                        className="gwe-bar-fill is-net"
                                        style={{ height: `${netPct}%` }}
                                      ></div>
                                    </div>
                                    <span className="gwe-bar-label">{pt.period}</span>
                                    <small className="gwe-bar-sub">{pt.orders} ord</small>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Row 4: 3-Column Bottom Intelligence Row (Recent Activity + Top 3 Best-Selling Products + Real Hub Matrix) */}
                  <div className="row g-3 mb-3">
                    <div className="col-lg-4">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>
                              <i className="fas fa-history text-danger me-2"></i>
                              Recent Fulfilment Activity
                            </h5>
                            <small>Latest orders in selected period</small>
                          </div>
                          <button
                            type="button"
                            className="gwe-action-btn"
                            onClick={() => selectTab('orders')}
                          >
                            All ↗
                          </button>
                        </div>
                        <div className="d-flex flex-column gap-2">
                          {(overview?.recent_orders || []).length === 0 ? (
                            <p className="text-muted small mb-0">No orders in selected period.</p>
                          ) : (
                            (overview?.recent_orders || []).slice(0, 3).map((o) => (
                              <div
                                key={o.id}
                                className="gwe-channel-row is-clickable"
                                onClick={() => setSelectedOrder(o)}
                              >
                                <div className="d-flex align-items-center gap-2">
                                  <div className="gwe-table-thumb-box" style={{ width: 38, height: 38 }}>
                                    <img
                                      src={
                                        o.items?.[0]?.image || '/assets/img/industrial-scales.png'
                                      }
                                      alt={o.order_number}
                                    />
                                  </div>
                                  <div>
                                    <strong className="d-block" style={{ fontSize: '12.5px' }}>
                                      {o.items?.[0]?.product_name || o.order_number}
                                    </strong>
                                    <small className="text-muted">
                                      Qty: {o.items?.[0]?.quantity || 1} •{' '}
                                      <span className="text-danger fw-bold">{o.delivery_city}</span>
                                    </small>
                                  </div>
                                </div>
                                <strong className="gwe-tabular">{formatZMW(o.total_amount)}</strong>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="col-lg-4">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>
                              <i className="fas fa-award text-danger me-2"></i>
                              Top 3 Best-Selling Products
                            </h5>
                            <small>Ranked by real paid revenue &amp; units sold</small>
                          </div>
                          <button
                            type="button"
                            className="gwe-action-btn"
                            onClick={() => selectTab('products')}
                          >
                            Catalogue ↗
                          </button>
                        </div>
                        {(() => {
                          const top3 = (overview?.top_products || []).slice(0, 3);
                          if (top3.length === 0) {
                            return (
                              <div className="text-muted small py-4 text-center">
                                No paid product sales in selected period.
                              </div>
                            );
                          }
                          const maxRev = Math.max(...top3.map((p) => Number(p.revenue_zmw || 0)), 1);
                          return (
                            <div className="gwe-top3-bars-stage">
                              {top3.map((p, idx) => {
                                const pct = Math.max(24, Math.round((Number(p.revenue_zmw || 0) / maxRev) * 90));
                                return (
                                  <div className="gwe-top3-bar-item" key={p.id || p.name}>
                                    <div
                                      className={`gwe-top3-bar-block rank-${idx + 1}`}
                                      style={{ height: `${pct}%` }}
                                      title={`${p.name} — ${p.units_sold} sold • ${formatZMW(p.revenue_zmw)}`}
                                    >
                                      <span>{p.units_sold} sold</span>
                                    </div>
                                    <span className="gwe-top3-label">{p.name}</span>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="col-lg-4">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>
                              <i className="fas fa-map-marked-alt text-danger me-2"></i>
                              Regional Hub Dispatch Matrix
                            </h5>
                            <small>Real Mon–Fri order counts by hub</small>
                          </div>
                          <span className="gwe-trend-pill up">
                            {(overview?.charts?.sales_by_location || []).length} Hubs
                          </span>
                        </div>

                        <div className="d-flex flex-column gap-1 mb-3">
                          {(overview?.charts?.sales_by_location || []).slice(0, 3).map((loc) => (
                            <div
                              key={loc.city}
                              className="d-flex justify-content-between small py-1 border-bottom"
                            >
                              <span className="text-muted">{loc.city} Hub:</span>
                              <strong className="gwe-tabular">{formatZMW(loc.revenue)}</strong>
                            </div>
                          ))}
                        </div>

                        <div className="gwe-heatmap-grid">
                          <span></span>
                          <span className="text-center text-muted fw-bold">Mon</span>
                          <span className="text-center text-muted fw-bold">Tue</span>
                          <span className="text-center text-muted fw-bold">Wed</span>
                          <span className="text-center text-muted fw-bold">Thu</span>
                          <span className="text-center text-muted fw-bold">Fri</span>

                          {(overview?.charts?.hub_dispatch_matrix || []).map((row) => (
                            <React.Fragment key={row.city}>
                              <span className="text-muted fw-bold">{row.city}</span>
                              {row.days.map((cnt, dIdx) => {
                                const lvl = cnt >= 4 ? 'level-4' : cnt >= 3 ? 'level-3' : cnt >= 1 ? 'level-2' : '';
                                return (
                                  <div key={dIdx} className={`gwe-heatmap-cell ${lvl}`}>
                                    {cnt}
                                  </div>
                                );
                              })}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Row 5: Recent Customer Orders Table */}
                  <div className="gwe-panel">
                    <div className="gwe-panel-header">
                      <div>
                        <h5>Recent Customer Orders</h5>
                        <small>Click any order row to open fulfilment timeline &amp; ZRA tax invoice</small>
                      </div>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="gwe-solid-btn is-primary"
                          onClick={() => selectTab('banners')}
                        >
                          <i className="fas fa-images"></i> Open Banner Studio
                        </button>
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() => selectTab('orders')}
                        >
                          View All Orders
                        </button>
                      </div>
                    </div>
                    <div className="table-responsive">
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>Order Ref</th>
                            <th>Customer &amp; Company</th>
                            <th>City</th>
                            <th>Payment Gateway</th>
                            <th>Payment</th>
                            <th>Fulfilment Status</th>
                            <th className="text-end">Total (ZMW)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(overview?.recent_orders || []).map((o) => (
                            <tr
                              key={o.id}
                              onClick={() => setSelectedOrder(o)}
                              className="is-clickable"
                            >
                              <td>
                                <strong>{o.order_number}</strong>
                              </td>
                              <td>
                                <strong>{o.customer_name}</strong>
                                {o.customer_company && (
                                  <small className="d-block text-muted">
                                    {o.customer_company}
                                  </small>
                                )}
                              </td>
                              <td>{o.delivery_city}</td>
                              <td>{o.payment_method}</td>
                              <td>
                                <span
                                  className={`gwe-status-tag ${
                                    o.payment_status === 'Paid' ? 'is-paid' : 'is-pending'
                                  }`}
                                >
                                  {o.payment_status}
                                </span>
                              </td>
                              <td>
                                <span className="gwe-status-tag is-info">{o.order_status}</span>
                              </td>
                              <td className="text-end">
                                <strong>{formatZMW(o.total_amount)}</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  2. PROMOTIONAL BANNER MANAGER — BILDIT LIVE EDITOR STUDIO (Image 2)
                  ============================================================ */}
              {activeTab === 'banners' && (
                <div>
                  {/* Bildit-Inspired Interactive Live Banner Editor Studio */}
                  {(() => {
                    const studioBanner =
                      banners.find((b) => b.id === selectedBannerStudioId) ||
                      banners[0] ||
                      bannerForm;
                    return (
                      <div className="gwe-bildit-studio-shell">
                        <div className="gwe-bildit-topbar">
                          <div className="d-flex align-items-center gap-3">
                            <div className="gwe-bildit-browser-dots">
                              <span></span>
                              <span></span>
                              <span></span>
                            </div>
                            <div className="gwe-bildit-url-bar">
                              <i className="fas fa-lock text-success"></i>
                              <span>
                                globalweighing.co.zm{studioBanner.destination_url || '/shop'}
                              </span>
                            </div>
                          </div>

                          <div className="d-flex flex-wrap align-items-center gap-2">
                            <select
                              className="gwe-flat-select"
                              value={studioBanner.id || ''}
                              onChange={(e) => setSelectedBannerStudioId(Number(e.target.value))}
                            >
                              {banners.map((b) => (
                                <option key={b.id} value={b.id}>
                                  Slot: {b.placement} — {b.internal_name} ({b.status})
                                </option>
                              ))}
                            </select>

                            <span className="small text-muted fw-bold">
                              <i className="far fa-calendar-alt me-1"></i>
                              {(studioBanner.start_at || '2026-11-01T00:00:00Z').replace('T', ' ').slice(0, 16)}
                            </span>

                            <div className="gwe-bildit-device-switcher">
                              {[
                                { id: 'desktop', icon: 'fas fa-desktop', label: 'Desktop' },
                                { id: 'tablet', icon: 'fas fa-tablet-alt', label: 'Tablet' },
                                { id: 'mobile', icon: 'fas fa-mobile-alt', label: 'Mobile' },
                              ].map((dev) => (
                                <button
                                  key={dev.id}
                                  type="button"
                                  className={`gwe-bildit-device-btn ${
                                    bannerPreviewDevice === dev.id ? 'is-active' : ''
                                  }`}
                                  onClick={() => setBannerPreviewDevice(dev.id)}
                                >
                                  <i className={dev.icon}></i>
                                  <span>{dev.label}</span>
                                </button>
                              ))}
                            </div>

                            <button
                              type="button"
                              className="gwe-action-btn"
                              onClick={() => {
                                setBannerForm(studioBanner);
                                setBannerModalOpen(true);
                              }}
                            >
                              <i className="fas fa-sliders-h"></i> Customize Banner
                            </button>

                            <button
                              type="button"
                              className="gwe-solid-btn is-primary"
                              onClick={() =>
                                studioBanner.id
                                  ? handleBannerAction(studioBanner.id, 'publish')
                                  : setBannerModalOpen(true)
                              }
                            >
                              <i className="fas fa-cloud-upload-alt"></i> Publish
                            </button>
                          </div>
                        </div>

                        <div className="gwe-bildit-canvas-wrap">
                          <div className="gwe-bildit-slot-bar">
                            <div className="d-flex align-items-center gap-2">
                              <span className="gwe-bildit-slot-tag">
                                <i className="fas fa-vector-square"></i> SLOT:{' '}
                                {studioBanner.placement}
                              </span>
                              <span className="gwe-bildit-live-badge">
                                <i className="fas fa-bolt"></i> BANNER • {studioBanner.status}
                              </span>
                            </div>
                            <span className="small text-muted">
                              Viewport: <strong>{bannerPreviewDevice.toUpperCase()}</strong> •
                              Campaign: <strong>{studioBanner.campaign_name}</strong>
                            </span>
                          </div>

                          <div
                            className="gwe-banner-preview-frame"
                            style={{
                              maxWidth:
                                bannerPreviewDevice === 'mobile'
                                  ? '380px'
                                  : bannerPreviewDevice === 'tablet'
                                  ? '740px'
                                  : '100%',
                              minHeight: bannerPreviewDevice === 'mobile' ? '280px' : '270px',
                              backgroundImage: `url(${
                                bannerPreviewDevice === 'mobile'
                                  ? studioBanner.mobile_image || studioBanner.desktop_image
                                  : bannerPreviewDevice === 'tablet'
                                  ? studioBanner.tablet_image || studioBanner.desktop_image
                                  : studioBanner.desktop_image
                              })`,
                              backgroundPosition: studioBanner.focal_point || 'center center',
                              backgroundSize: 'cover',
                              textAlign: studioBanner.text_alignment || 'left',
                            }}
                          >
                            <div
                              className="gwe-banner-preview-overlay"
                              style={{
                                backgroundColor: studioBanner.overlay_color || '#0B0E14',
                                opacity: studioBanner.overlay_opacity ?? 0.72,
                              }}
                            ></div>
                            <div className="gwe-banner-preview-content">
                              <span className="gwe-banner-preview-tag">
                                {studioBanner.campaign_name}
                              </span>
                              <h3 style={{ color: studioBanner.text_color || '#FFFFFF' }}>
                                {studioBanner.headline}
                              </h3>
                              <p style={{ color: studioBanner.text_color || '#FFFFFF' }}>
                                {studioBanner.subtitle}
                              </p>
                              <div className="d-inline-flex flex-wrap gap-2">
                                <span
                                  className="gwe-banner-preview-cta"
                                  style={{
                                    backgroundColor: studioBanner.cta_bg_color || '#F30F0F',
                                    color: studioBanner.cta_text_color || '#FFFFFF',
                                    borderRadius: '4px',
                                  }}
                                >
                                  {studioBanner.cta_text || 'Shop Equipment'}
                                </span>
                                <span
                                  className="gwe-banner-preview-cta"
                                  style={{
                                    backgroundColor: '#FFFFFF',
                                    color: '#121315',
                                    borderRadius: '4px',
                                  }}
                                >
                                  Explore Specifications
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="gwe-panel mb-4">
                    <div className="gwe-panel-header">
                      <div>
                        <h5>Promotional Banner Library &amp; Storefront Publisher</h5>
                        <small>
                          Publish desktop, tablet &amp; mobile banners directly to the public eCommerce storefront (/shop) without code changes
                        </small>
                      </div>
                      <button
                        type="button"
                        className="gwe-solid-btn is-primary"
                        onClick={() => {
                          setBannerForm({
                            id: null,
                            internal_name: 'New Storefront Promotional Banner',
                            headline: 'Precision Weighing Solutions — Special Campaign Offer',
                            subtitle: 'Order ZABS-Certified Weighbridges & Industrial Scales Online Today.',
                            description: 'Includes 20-ton certified test-weight calibration.',
                            cta_text: 'Shop Equipment Now',
                            destination_url: '/shop',
                            campaign_name: '2026 Mining & Harvest Weighbridge Campaign',
                            placement: 'homepage_hero',
                            display_order: 1,
                            status: 'Published',
                            desktop_image: '/assets/img/home-page.jpg',
                            tablet_image: '/assets/img/weighing-equipment-3-slider-1500w.jpg',
                            mobile_image: '/assets/img/project1.jpg',
                            focal_point: 'center center',
                            text_alignment: 'left',
                            text_position: 'middle-left',
                            text_color: '#FFFFFF',
                            background_color: '#121315',
                            overlay_color: '#0B0E14',
                            overlay_opacity: 0.72,
                            banner_height: '420px',
                            cta_bg_color: '#F30F0F',
                            cta_text_color: '#FFFFFF',
                            cta_style: 'solid',
                            start_at: '2026-11-01T00:00:00Z',
                            end_at: '2027-03-31T23:59:59Z',
                          });
                          setBannerModalOpen(true);
                        }}
                      >
                        <i className="fas fa-plus"></i> Create New Banner
                      </button>
                    </div>

                    {/* Filter & Search Bar */}
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      <input
                        type="text"
                        className="gwe-flat-input"
                        style={{ maxWidth: '320px' }}
                        placeholder="Search banners by name, headline, campaign..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                      <select
                        className="gwe-flat-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All Statuses</option>
                        <option value="Published">Published</option>
                        <option value="Scheduled">Scheduled</option>
                        <option value="Draft">Draft</option>
                        <option value="Paused">Paused</option>
                        <option value="Expired">Expired</option>
                        <option value="Archived">Archived</option>
                      </select>
                    </div>

                    <div className="table-responsive">
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>Banner Thumbnail</th>
                            <th>Banner Name &amp; Headline</th>
                            <th>Placement</th>
                            <th>Campaign</th>
                            <th>Status</th>
                            <th>Schedule (Start → Expiry)</th>
                            <th>Performance (Impr / Clicks / CTR / Rev)</th>
                            <th className="text-end">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {banners
                            .filter((b) => {
                              if (statusFilter !== 'all' && b.status !== statusFilter) return false;
                              if (
                                searchTerm &&
                                !`${b.internal_name} ${b.headline} ${b.campaign_name}`
                                  .toLowerCase()
                                  .includes(searchTerm.toLowerCase())
                              ) {
                                return false;
                              }
                              return true;
                            })
                            .map((b) => (
                              <tr key={b.id}>
                                <td style={{ width: '110px' }}>
                                  <img
                                    src={b.desktop_image}
                                    alt={b.internal_name}
                                    style={{
                                      width: '96px',
                                      height: '52px',
                                      objectFit: 'cover',
                                      display: 'block',
                                    }}
                                  />
                                </td>
                                <td>
                                  <strong>{b.internal_name}</strong>
                                  <small className="d-block text-muted">{b.headline}</small>
                                </td>
                                <td>
                                  <code>{b.placement}</code>
                                  <small className="d-block">Priority #{b.display_order}</small>
                                </td>
                                <td>{b.campaign_name}</td>
                                <td>
                                  <span
                                    className={`gwe-status-tag ${
                                      b.status === 'Published'
                                        ? 'is-paid'
                                        : b.status === 'Scheduled'
                                        ? 'is-info'
                                        : 'is-pending'
                                    }`}
                                  >
                                    {b.status}
                                  </span>
                                </td>
                                <td className="small">
                                  <div>Start: {(b.start_at || 'Immediate').slice(0, 10)}</div>
                                  <div>Exp: {(b.end_at || 'No Expiry').slice(0, 10)}</div>
                                </td>
                                <td className="small">
                                  <div>
                                    <strong>{b.impressions_count.toLocaleString()}</strong> impr •{' '}
                                    <strong>{b.clicks_count.toLocaleString()}</strong> clicks (
                                    {b.ctr_percent}% CTR)
                                  </div>
                                  <div className="text-danger fw-bold">
                                    {b.conversions_count} conv • {formatZMW(b.revenue_attributed)}
                                  </div>
                                </td>
                                <td className="text-end">
                                  <div className="d-inline-flex flex-wrap gap-1 justify-content-end">
                                    <button
                                      type="button"
                                      className="gwe-action-btn"
                                      onClick={() => {
                                        setBannerForm(b);
                                        setBannerModalOpen(true);
                                      }}
                                    >
                                      Edit / Preview
                                    </button>
                                    {b.status !== 'Published' ? (
                                      <button
                                        type="button"
                                        className="gwe-action-btn is-green"
                                        onClick={() => handleBannerAction(b.id, 'publish')}
                                      >
                                        Publish
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="gwe-action-btn"
                                        onClick={() => handleBannerAction(b.id, 'unpublish')}
                                      >
                                        Pause
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      className="gwe-action-btn"
                                      onClick={() => handleBannerAction(b.id, 'duplicate')}
                                    >
                                      Copy
                                    </button>
                                    <button
                                      type="button"
                                      className="gwe-action-btn is-red"
                                      onClick={() => handleBannerAction(b.id, 'delete')}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  3. PRODUCT CATALOGUE MANAGEMENT (Section 6)
                  ============================================================ */}
              {activeTab === 'products' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Product Catalogue Management ({products.length} Equipment Models)</h5>
                      <small>
                        Manage SKUs, regular/sale/cost prices, profit margins, stock thresholds, variants &amp; SEO
                      </small>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="gwe-solid-btn"
                        onClick={() =>
                          handleExportCSV(
                            'GWE-Products-Catalogue.csv',
                            products.map((p) => ({
                              SKU: p.sku,
                              Name: p.name,
                              Category: p.category_name,
                              Brand: p.brand_name,
                              Regular_Price_ZMW: p.regular_price,
                              Sale_Price_ZMW: p.sale_price || '',
                              Cost_Price_ZMW: p.cost_price,
                              Margin_Pct: p.profit_margin_percent,
                              Stock: p.stock_quantity,
                              Status: p.status,
                            }))
                          )
                        }
                      >
                        <i className="fas fa-file-csv me-1"></i> Export CSV
                      </button>
                      <button
                        type="button"
                        className="gwe-solid-btn is-primary"
                        onClick={() => {
                          setEditingProduct({
                            id: null,
                            name: '',
                            sku: `GWE-EQ-${Math.floor(100 + Math.random() * 900)}`,
                            barcode: '6009800700112',
                            category_id: categories[0]?.id || 1,
                            brand_id: brands[0]?.id || 1,
                            short_description: '',
                            full_description: '',
                            main_image: '/assets/img/industrial-scales.png',
                            gallery: [],
                            regular_price: 15000,
                            sale_price: '',
                            cost_price: 9000,
                            stock_quantity: 10,
                            min_stock_level: 3,
                            weight_kg: 45,
                            dimensions: '1000 × 1000 × 120 mm',
                            capacity_label: '1,000 kg – 3,000 kg',
                            certification: 'ZABS & OIML Class III Certified',
                            warranty: '24 Months Warranty',
                            status: 'published',
                            is_featured: true,
                          });
                          setProductModalOpen(true);
                        }}
                      >
                        <i className="fas fa-plus me-1"></i> Add Product
                      </button>
                    </div>
                  </div>

                  {/* Shodai-Inspired 2-Tier Filter Bar (Reference Image 4) */}
                  <div className="gwe-shodai-filter-bar">
                    <div className="gwe-shodai-filter-col">
                      <label>Search Equipment or SKU</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Search name, SKU, capacity..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    <div className="gwe-shodai-filter-col">
                      <label>Category</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                      >
                        <option value="all">All Categories ({products.length})</option>
                        {categories.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.name} ({c.product_count})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="gwe-shodai-filter-col">
                      <label>Publication Status</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All Statuses</option>
                        <option value="published">● Published</option>
                        <option value="draft">● Draft</option>
                        <option value="archived">● Archived</option>
                      </select>
                    </div>
                    <div className="gwe-shodai-filter-col">
                      <label>Warehouse Hub</label>
                      <select className="gwe-flat-select w-100" defaultValue="all">
                        <option value="all">All 4 Zambian Hubs</option>
                        <option value="LUS">Lusaka HQ (Northmead)</option>
                        <option value="KIT">Kitwe Copperbelt Hub</option>
                        <option value="NDO">Ndola Industrial Hub</option>
                        <option value="CHO">Choma Southern Hub</option>
                      </select>
                    </div>
                  </div>

                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th style={{ width: '36px' }}>
                            <input type="checkbox" aria-label="Select all products" />
                          </th>
                          <th>Product Name &amp; SKU</th>
                          <th>Category / Brand</th>
                          <th>Unit Price (ZMW)</th>
                          <th>Cost &amp; Margin</th>
                          <th>Stock</th>
                          <th>Status</th>
                          <th className="text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products
                          .filter((p) => {
                            if (statusFilter !== 'all' && p.status !== statusFilter) return false;
                            if (
                              categoryFilter !== 'all' &&
                              String(p.category_id) !== categoryFilter
                            )
                              return false;
                            if (
                              searchTerm &&
                              !`${p.name} ${p.sku} ${p.category_name}`
                                .toLowerCase()
                                .includes(searchTerm.toLowerCase())
                            ) {
                              return false;
                            }
                            return true;
                          })
                          .map((p) => (
                            <tr key={p.id}>
                              <td>
                                <input type="checkbox" aria-label={`Select ${p.name}`} />
                              </td>
                              <td>
                                <div className="d-flex align-items-center gap-3">
                                  <div className="gwe-table-thumb-box">
                                    <img src={p.main_image} alt={p.name} />
                                  </div>
                                  <div>
                                    <strong>{p.name}</strong>
                                    <small className="d-block text-muted">
                                      SKU: <code>{p.sku}</code> • {p.capacity_label}
                                    </small>
                                  </div>
                                </div>
                              </td>
                              <td>
                                <div>{p.category_name}</div>
                                <small className="text-muted">{p.brand_name}</small>
                              </td>
                              <td>
                                <strong>{formatZMW(p.effective_price)}</strong>
                                {p.sale_price && (
                                  <small className="d-block text-muted text-decoration-line-through">
                                    {formatZMW(p.regular_price)}
                                  </small>
                                )}
                              </td>
                              <td>
                                <div>{formatZMW(p.cost_price)}</div>
                                <small className="text-success fw-bold">
                                  {p.profit_margin_percent}% margin
                                </small>
                              </td>
                              <td>
                                <span
                                  className={`gwe-status-tag ${
                                    p.is_low_stock ? 'is-danger' : 'is-paid'
                                  }`}
                                >
                                  {p.stock_quantity} units
                                </span>
                              </td>
                              <td>
                                <span
                                  className={`gwe-status-tag ${
                                    p.status === 'published' ? 'is-paid' : 'is-pending'
                                  }`}
                                >
                                  {p.status === 'published' ? 'Active' : 'Hidden'}
                                </span>
                              </td>
                              <td className="text-end">
                                <div className="d-inline-flex align-items-center gap-1">
                                  <button
                                    type="button"
                                    className="gwe-btn-edit-pill"
                                    onClick={() => {
                                      setEditingProduct({
                                        ...p,
                                        _original_regular_price: p.regular_price,
                                        _original_sale_price: p.sale_price,
                                        clear_discount: false,
                                      });
                                      setProductModalOpen(true);
                                    }}
                                  >
                                    <i className="fas fa-pen"></i> Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="gwe-btn-icon-square"
                                    title={
                                      p.status === 'published'
                                        ? 'Hide Product from Shop'
                                        : 'Show / Publish Product on Shop'
                                    }
                                    onClick={async () => {
                                      const nextStatus =
                                        p.status === 'published' ? 'hidden' : 'published';
                                      await apiRequest(`/products/${p.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({ status: nextStatus }),
                                      });
                                      showNotice(
                                        nextStatus === 'hidden'
                                          ? `Hidden "${p.name}" from public shop`
                                          : `Published "${p.name}" to public shop`
                                      );
                                      loadAllAdminData();
                                    }}
                                  >
                                    <i
                                      className={`fas ${
                                        p.status === 'published' ? 'fa-eye-slash' : 'fa-eye text-success'
                                      }`}
                                    ></i>
                                  </button>
                                  <button
                                    type="button"
                                    className="gwe-btn-icon-square"
                                    title="Duplicate Product"
                                    onClick={async () => {
                                      await apiRequest(`/products/${p.id}/duplicate`, {
                                        method: 'POST',
                                      });
                                      showNotice(`Duplicated ${p.sku}`);
                                      loadAllAdminData();
                                    }}
                                  >
                                    <i className="far fa-copy"></i>
                                  </button>
                                  <button
                                    type="button"
                                    className="gwe-btn-icon-square"
                                    title="Delete Product"
                                    onClick={async () => {
                                      const ok = await confirmAction({
                                        title: 'Delete Product',
                                        message: `Are you sure you want to permanently delete "${p.name}" (SKU: ${p.sku})?`,
                                        detail: 'This will remove the product from the public shop and admin inventory.',
                                        confirmText: 'Yes, Delete Product',
                                        variant: 'danger',
                                      });
                                      if (!ok) return;
                                      try {
                                        await apiRequest(`/products/${p.id}`, {
                                          method: 'DELETE',
                                        });
                                        showNotice(`Deleted ${p.sku}`, 'deleted');
                                        loadAllAdminData();
                                      } catch (err) {
                                        showNotice(`Delete Error: ${err.message}`, 'error');
                                      }
                                    }}
                                  >
                                    <i className="far fa-trash-alt"></i>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Shodai Numbered Pagination Bar (< 1 2 3 >) */}
                  <div className="gwe-pagination-bar">
                    <span className="gwe-pagination-info">
                      Showing all matching ZABS-certified weighing equipment models
                    </span>
                    <div className="gwe-pagination-pages">
                      <button
                        type="button"
                        className="gwe-page-btn"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        ‹
                      </button>
                      {[1, 2, 3].map((pg) => (
                        <button
                          key={pg}
                          type="button"
                          className={`gwe-page-btn ${currentPage === pg ? 'is-active' : ''}`}
                          onClick={() => setCurrentPage(pg)}
                        >
                          {pg}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="gwe-page-btn"
                        onClick={() => setCurrentPage((p) => Math.min(3, p + 1))}
                      >
                        ›
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  4A. CATEGORIES MANAGEMENT (Dedicated Full-Width CRUD Page)
                  ============================================================ */}
              {activeTab === 'categories' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Equipment Categories ({categories.length})</h5>
                      <small>Create, edit, organize, or remove storefront equipment categories</small>
                    </div>
                  </div>

                  <form
                    className="row g-2 mb-4 p-3 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newCategoryForm.name.trim()) return;
                      try {
                        if (newCategoryForm.id) {
                          await apiRequest(`/categories/${newCategoryForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newCategoryForm),
                          });
                          showNotice(`Updated category "${newCategoryForm.name}"`);
                        } else {
                          await apiRequest('/categories', {
                            method: 'POST',
                            body: JSON.stringify(newCategoryForm),
                          });
                          showNotice(`Created category "${newCategoryForm.name}"`);
                        }
                        setNewCategoryForm({ id: null, name: '', slug: '', description: '', is_visible: true });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Category Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-12">
                      <div className="gwe-form-section-title mb-2">
                        {newCategoryForm.id ? `Editing Category #${newCategoryForm.id}` : 'Add New Category'}
                      </div>
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Category Name *"
                        value={newCategoryForm.name}
                        onChange={(e) =>
                          setNewCategoryForm({ ...newCategoryForm, name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="URL Slug (auto)"
                        value={newCategoryForm.slug || ''}
                        onChange={(e) =>
                          setNewCategoryForm({ ...newCategoryForm, slug: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Short description for storefront"
                        value={newCategoryForm.description || ''}
                        onChange={(e) =>
                          setNewCategoryForm({ ...newCategoryForm, description: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-1 d-flex align-items-center">
                      <label className="small d-flex align-items-center gap-1 mb-0">
                        <input
                          type="checkbox"
                          checked={newCategoryForm.is_visible !== false}
                          onChange={(e) =>
                            setNewCategoryForm({ ...newCategoryForm, is_visible: e.target.checked })
                          }
                        />
                        Visible
                      </label>
                    </div>
                    <div className="col-md-3 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-fill">
                        {newCategoryForm.id ? 'Save Category' : '+ Add Category'}
                      </button>
                      {newCategoryForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn secondary"
                          onClick={() =>
                            setNewCategoryForm({ id: null, name: '', slug: '', description: '', image: '', is_visible: true })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <div className="col-12 mt-2">
                      <MinioImageUploader
                        label="Category Image (MinIO Drag & Drop)"
                        value={newCategoryForm.image || ''}
                        entityType="category"
                        entityId={newCategoryForm.id}
                        compact
                        onChange={(url) => setNewCategoryForm({ ...newCategoryForm, image: url })}
                      />
                    </div>
                  </form>

                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Category Name &amp; Description</th>
                          <th>URL Slug</th>
                          <th>Products</th>
                          <th>Visibility</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {categories.map((c) => (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.name}</strong>
                              <small className="d-block text-muted">{c.description}</small>
                            </td>
                            <td>
                              <code>{c.slug}</code>
                            </td>
                            <td>
                              <strong>{c.product_count}</strong>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`gwe-status-tag border-0 ${
                                  c.is_visible !== false ? 'is-paid' : 'is-pending'
                                }`}
                                style={{ cursor: 'pointer' }}
                                title="Click to toggle storefront visibility"
                                onClick={async () => {
                                  try {
                                    await apiRequest(`/categories/${c.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({ is_visible: !(c.is_visible !== false) }),
                                    });
                                    showNotice(
                                      `Category "${c.name}" is now ${c.is_visible !== false ? 'Hidden' : 'Visible'}`
                                    );
                                    loadAllAdminData();
                                  } catch (err) {
                                    showNotice(`Visibility Error: ${err.message}`);
                                  }
                                }}
                              >
                                {c.is_visible !== false ? 'Visible' : 'Hidden'}
                              </button>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewCategoryForm({
                                      id: c.id,
                                      name: c.name,
                                      slug: c.slug,
                                      description: c.description || '',
                                      is_visible: c.is_visible !== false,
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-btn-icon-square"
                                  title="Delete Category"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete category "${c.name}"?`)) return;
                                    try {
                                      await apiRequest(`/categories/${c.id}`, { method: 'DELETE' });
                                      showNotice(`Deleted category "${c.name}"`);
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Delete Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  <i className="far fa-trash-alt"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  4B. BRANDS MANAGEMENT (Dedicated Full-Width CRUD Page)
                  ============================================================ */}
              {activeTab === 'brands' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Authorized Weighing Brands ({brands.length})</h5>
                      <small>Manage OEM weighing manufacturers, country of origin, and active status</small>
                    </div>
                  </div>

                  <form
                    className="row g-2 mb-4 p-3 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newBrandForm.name.trim()) return;
                      try {
                        if (newBrandForm.id) {
                          await apiRequest(`/brands/${newBrandForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newBrandForm),
                          });
                          showNotice(`Updated brand "${newBrandForm.name}"`);
                        } else {
                          await apiRequest('/brands', {
                            method: 'POST',
                            body: JSON.stringify(newBrandForm),
                          });
                          showNotice(`Added brand "${newBrandForm.name}"`);
                        }
                        setNewBrandForm({ id: null, name: '', country_origin: 'Zambia', description: '', is_visible: true });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Brand Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-12">
                      <div className="gwe-form-section-title mb-2">
                        {newBrandForm.id ? `Editing Brand #${newBrandForm.id}` : 'Add New Brand'}
                      </div>
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Brand Name (e.g. Mettler Toledo) *"
                        value={newBrandForm.name}
                        onChange={(e) =>
                          setNewBrandForm({ ...newBrandForm, name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Country of Origin"
                        value={newBrandForm.country_origin || ''}
                        onChange={(e) =>
                          setNewBrandForm({ ...newBrandForm, country_origin: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Brand description / specialization"
                        value={newBrandForm.description || ''}
                        onChange={(e) =>
                          setNewBrandForm({ ...newBrandForm, description: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-1 d-flex align-items-center">
                      <label className="small d-flex align-items-center gap-1 mb-0">
                        <input
                          type="checkbox"
                          checked={newBrandForm.is_visible !== false}
                          onChange={(e) =>
                            setNewBrandForm({ ...newBrandForm, is_visible: e.target.checked })
                          }
                        />
                        Active
                      </label>
                    </div>
                    <div className="col-md-3 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-fill">
                        {newBrandForm.id ? 'Save Brand' : '+ Add Brand'}
                      </button>
                      {newBrandForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn secondary"
                          onClick={() =>
                            setNewBrandForm({ id: null, name: '', country_origin: 'Zambia', description: '', logo: '', is_visible: true })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                    <div className="col-12 mt-2">
                      <MinioImageUploader
                        label="Brand Logo (MinIO Drag & Drop)"
                        value={newBrandForm.logo || ''}
                        entityType="brand"
                        entityId={newBrandForm.id}
                        compact
                        onChange={(url) => setNewBrandForm({ ...newBrandForm, logo: url })}
                      />
                    </div>
                  </form>

                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Brand Name &amp; Description</th>
                          <th>Country of Origin</th>
                          <th>Products</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {brands.map((b) => (
                          <tr key={b.id}>
                            <td>
                              <strong>{b.name}</strong>
                              <small className="d-block text-muted">{b.description}</small>
                            </td>
                            <td>{b.country_origin}</td>
                            <td>
                              <strong>{b.product_count}</strong>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`gwe-status-tag border-0 ${
                                  b.is_visible !== false ? 'is-paid' : 'is-pending'
                                }`}
                                style={{ cursor: 'pointer' }}
                                title="Click to toggle brand status"
                                onClick={async () => {
                                  try {
                                    await apiRequest(`/brands/${b.id}`, {
                                      method: 'PUT',
                                      body: JSON.stringify({ is_visible: !(b.is_visible !== false) }),
                                    });
                                    showNotice(
                                      `Brand "${b.name}" is now ${b.is_visible !== false ? 'Hidden' : 'Active'}`
                                    );
                                    loadAllAdminData();
                                  } catch (err) {
                                    showNotice(`Status Error: ${err.message}`);
                                  }
                                }}
                              >
                                {b.is_visible !== false ? 'Active' : 'Hidden'}
                              </button>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewBrandForm({
                                      id: b.id,
                                      name: b.name,
                                      country_origin: b.country_origin || 'Zambia',
                                      description: b.description || '',
                                      is_visible: b.is_visible !== false,
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-btn-icon-square"
                                  title="Delete Brand"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete brand "${b.name}"?`)) return;
                                    try {
                                      await apiRequest(`/brands/${b.id}`, { method: 'DELETE' });
                                      showNotice(`Deleted brand "${b.name}"`);
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Delete Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  <i className="far fa-trash-alt"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  5A. INVENTORY MANAGEMENT & WAREHOUSE LEDGER (Dedicated)
                  ============================================================ */}
              {activeTab === 'inventory' && (
                <div>
                  <div className="gwe-kpi-grid mb-4">
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Total Units in Stock</span>
                      <strong className="gwe-kpi-value">
                        {inventoryData?.summary?.total_units_in_stock || 0}
                      </strong>
                      <span className="gwe-kpi-delta">
                        Across {inventoryData?.summary?.warehouses_count || 0} Zambian Depots
                      </span>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Inventory Cost Valuation</span>
                      <strong className="gwe-kpi-value">
                        {formatZMW(inventoryData?.summary?.inventory_cost_valuation_zmw)}
                      </strong>
                      <span className="gwe-kpi-delta">Audited landed cost</span>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Inventory Retail Valuation</span>
                      <strong className="gwe-kpi-value">
                        {formatZMW(inventoryData?.summary?.inventory_retail_valuation_zmw)}
                      </strong>
                      <span className="gwe-kpi-delta is-positive">Projected sales value</span>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Low Stock Alerts</span>
                      <strong className="gwe-kpi-value text-danger">
                        {inventoryData?.summary?.low_stock_count || 0}
                      </strong>
                      <span className="gwe-kpi-delta is-negative">Below min threshold</span>
                    </div>
                  </div>

                  <div className="row g-3 mb-4">
                    <div className="col-lg-5">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <h5>Record Stock Receipt / Adjustment / Transfer</h5>
                        </div>
                        <form onSubmit={handleStockAdjustment}>
                          <div className="mb-2">
                            <label className="small fw-bold d-block mb-1">Select Equipment</label>
                            <select
                              className="gwe-flat-select w-100"
                              value={stockAdjForm.product_id}
                              onChange={(e) =>
                                setStockAdjForm({
                                  ...stockAdjForm,
                                  product_id: Number(e.target.value),
                                })
                              }
                            >
                              {products.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.sku} — {p.name} (Stock: {p.stock_quantity})
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="row g-2 mb-2">
                            <div className="col-6">
                              <label className="small fw-bold d-block mb-1">Warehouse</label>
                              <select
                                className="gwe-flat-select w-100"
                                value={stockAdjForm.warehouse_id}
                                onChange={(e) =>
                                  setStockAdjForm({
                                    ...stockAdjForm,
                                    warehouse_id: Number(e.target.value),
                                  })
                                }
                              >
                                {(inventoryData?.warehouses || []).map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.code})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="col-6">
                              <label className="small fw-bold d-block mb-1">Operation Type</label>
                              <select
                                className="gwe-flat-select w-100"
                                value={stockAdjForm.movement_type}
                                onChange={(e) =>
                                  setStockAdjForm({
                                    ...stockAdjForm,
                                    movement_type: e.target.value,
                                  })
                                }
                              >
                                <option value="receipt">Goods Receipt (+)</option>
                                <option value="adjustment">Positive Adjustment (+)</option>
                                <option value="deduction">Stock Deduction (−)</option>
                                <option value="transfer">Warehouse Transfer (A → B)</option>
                              </select>
                            </div>
                          </div>
                          {stockAdjForm.movement_type === 'transfer' && (
                            <div className="mb-2">
                              <label className="small fw-bold d-block mb-1">
                                Destination Warehouse *
                              </label>
                              <select
                                className="gwe-flat-select w-100"
                                value={stockAdjForm.destination_warehouse_id}
                                onChange={(e) =>
                                  setStockAdjForm({
                                    ...stockAdjForm,
                                    destination_warehouse_id: Number(e.target.value),
                                  })
                                }
                              >
                                {(inventoryData?.warehouses || []).map((w) => (
                                  <option key={w.id} value={w.id}>
                                    {w.city} ({w.code})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <div className="row g-2 mb-3">
                            <div className="col-4">
                              <label className="small fw-bold d-block mb-1">Quantity</label>
                              <input
                                type="number"
                                min="1"
                                required
                                className="gwe-flat-input w-100"
                                value={stockAdjForm.quantity_change}
                                onChange={(e) =>
                                  setStockAdjForm({
                                    ...stockAdjForm,
                                    quantity_change: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="col-8">
                              <label className="small fw-bold d-block mb-1">Audit Reason *</label>
                              <input
                                type="text"
                                required
                                className="gwe-flat-input w-100"
                                value={stockAdjForm.reason}
                                onChange={(e) =>
                                  setStockAdjForm({ ...stockAdjForm, reason: e.target.value })
                                }
                              />
                            </div>
                          </div>
                          <button type="submit" className="gwe-solid-btn is-primary w-100">
                            Commit Stock Movement to Ledger
                          </button>
                        </form>
                      </div>
                    </div>

                    <div className="col-lg-7">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <h5>Nationwide Warehouses &amp; Regional Depots</h5>
                        </div>
                        <table className="gwe-table">
                          <thead>
                            <tr>
                              <th>Code</th>
                              <th>Warehouse Name &amp; Address</th>
                              <th>Manager</th>
                              <th className="text-end">Allocated Units</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(inventoryData?.warehouses || []).map((w) => (
                              <tr key={w.id}>
                                <td>
                                  <code>{w.code}</code>
                                </td>
                                <td>
                                  <strong>{w.name}</strong>
                                  <small className="d-block text-muted">{w.address}</small>
                                </td>
                                <td>{w.manager_name}</td>
                                <td className="text-end">
                                  <strong>{w.total_units} units</strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Audited Stock Movement Ledger */}
                  <div className="gwe-panel">
                    <div className="gwe-panel-header">
                      <h5>Auditable Stock Movement Ledger</h5>
                      <button
                        type="button"
                        className="gwe-solid-btn"
                        onClick={() =>
                          handleExportCSV(
                            'GWE-Inventory-Ledger.csv',
                            inventoryData?.movements || []
                          )
                        }
                      >
                        Export Ledger CSV
                      </button>
                    </div>
                    <div className="table-responsive">
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>Timestamp</th>
                            <th>Reference</th>
                            <th>Product &amp; SKU</th>
                            <th>Warehouse</th>
                            <th>Type</th>
                            <th>Change</th>
                            <th>Balance</th>
                            <th>Reason &amp; Actor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(inventoryData?.movements || []).map((m) => (
                            <tr key={m.id}>
                              <td className="small">{m.created_at.slice(0, 16).replace('T', ' ')}</td>
                              <td>
                                <code>{m.reference}</code>
                              </td>
                              <td>
                                <strong>{m.product_name}</strong>
                                <small className="d-block text-muted">{m.sku}</small>
                              </td>
                              <td>{m.warehouse_name}</td>
                              <td>
                                <span className="gwe-status-tag is-info">{m.movement_type}</span>
                              </td>
                              <td>
                                <strong
                                  className={
                                    m.quantity_change >= 0 ? 'text-success' : 'text-danger'
                                  }
                                >
                                  {m.quantity_change >= 0
                                    ? `+${m.quantity_change}`
                                    : m.quantity_change}
                                </strong>
                              </td>
                              <td>
                                <strong>{m.new_quantity}</strong> (was {m.previous_quantity})
                              </td>
                              <td className="small">
                                <div>{m.reason}</div>
                                <span className="text-muted">By {m.performed_by}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  5B. INVENTORY VALUATION & STOCK HEALTH REPORTS (Dedicated)
                  ============================================================ */}
              {activeTab === 'inventory-reports' && (
                <div>
                  <div className="gwe-kpi-grid mb-4">
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Total Units in Stock</span>
                      <strong className="gwe-kpi-value">
                        {inventoryData?.summary?.total_units_in_stock || 0}
                      </strong>
                      <span className="gwe-kpi-delta">
                        Across {inventoryData?.summary?.warehouses_count || 0} Zambian Depots
                      </span>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Landed Cost Valuation</span>
                      <strong className="gwe-kpi-value">
                        {formatZMW(inventoryData?.summary?.inventory_cost_valuation_zmw)}
                      </strong>
                      <span className="gwe-kpi-delta">Audited inventory asset</span>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Retail Valuation</span>
                      <strong className="gwe-kpi-value">
                        {formatZMW(inventoryData?.summary?.inventory_retail_valuation_zmw)}
                      </strong>
                      <span className="gwe-kpi-delta is-positive">Projected gross sales</span>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Low Stock Reorder Alerts</span>
                      <strong className="gwe-kpi-value text-danger">
                        {inventoryData?.summary?.low_stock_count || 0}
                      </strong>
                      <span className="gwe-kpi-delta is-negative">Below min threshold</span>
                    </div>
                  </div>

                  <div className="gwe-panel">
                    <div className="gwe-panel-header">
                      <div>
                        <h5>Equipment Stock Valuation &amp; Reorder Report ({products.length} SKUs)</h5>
                        <small>Per-SKU stock count, landed cost value, retail value, and reorder status</small>
                      </div>
                      <div className="d-flex gap-2">
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            handleExportCSV(
                              'GWE-Inventory-Valuation-Report.csv',
                              products.map((p) => ({
                                sku: p.sku,
                                name: p.name,
                                category: p.category_name,
                                stock_quantity: p.stock_quantity,
                                min_stock_level: p.min_stock_level,
                                cost_price_zmw: p.cost_price,
                                retail_price_zmw: p.effective_price ?? p.regular_price ?? 0,
                                total_cost_value_zmw: (p.cost_price || 0) * (p.stock_quantity || 0),
                                total_retail_value_zmw: (p.effective_price ?? p.regular_price ?? 0) * (p.stock_quantity || 0),
                                status: p.is_low_stock ? 'Low Stock' : 'Healthy',
                              }))
                            )
                          }
                        >
                          Export Valuation CSV
                        </button>
                        <button type="button" className="gwe-solid-btn is-primary" onClick={() => window.print()}>
                          Print Report
                        </button>
                      </div>
                    </div>
                    <div className="table-responsive">
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>SKU &amp; Equipment</th>
                            <th>Category</th>
                            <th className="text-end">In Stock</th>
                            <th className="text-end">Min Level</th>
                            <th className="text-end">Cost Valuation</th>
                            <th className="text-end">Retail Valuation</th>
                            <th>Health</th>
                          </tr>
                        </thead>
                        <tbody>
                          {products.map((p) => (
                            <tr key={p.id}>
                              <td>
                                <strong>{p.name}</strong>
                                <small className="d-block text-muted">
                                  <code>{p.sku}</code>
                                </small>
                              </td>
                              <td>{p.category_name}</td>
                              <td className="text-end">
                                <strong>{p.stock_quantity}</strong>
                              </td>
                              <td className="text-end">{p.min_stock_level}</td>
                              <td className="text-end">
                                {formatZMW((p.cost_price || 0) * (p.stock_quantity || 0))}
                              </td>
                              <td className="text-end">
                                <strong>{formatZMW((p.effective_price ?? p.regular_price ?? 0) * (p.stock_quantity || 0))}</strong>
                              </td>
                              <td>
                                <span className={`gwe-status-tag ${p.is_low_stock ? 'is-danger' : 'is-paid'}`}>
                                  {p.is_low_stock ? 'Reorder Needed' : 'Healthy'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  6A. SUPPLIERS MANAGEMENT (Dedicated Full-Width CRUD Page)
                  ============================================================ */}
              {activeTab === 'suppliers' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Approved Equipment Suppliers ({(suppliersData?.suppliers || []).length})</h5>
                      <small>Create, edit, update lead times, or remove approved weighing equipment suppliers</small>
                    </div>
                  </div>

                  <form
                    className="row g-2 mb-4 p-3 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!newSupplierForm.name.trim()) return;
                      try {
                        if (newSupplierForm.id) {
                          await apiRequest(`/suppliers/${newSupplierForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newSupplierForm),
                          });
                          showNotice(`Updated supplier "${newSupplierForm.name}"`);
                        } else {
                          await apiRequest('/suppliers', {
                            method: 'POST',
                            body: JSON.stringify({ kind: 'supplier', ...newSupplierForm }),
                          });
                          showNotice(`Added supplier "${newSupplierForm.name}"`);
                        }
                        setNewSupplierForm({
                          id: null,
                          name: '',
                          contact_person: '',
                          email: '',
                          phone: '+260 97',
                          country: 'Zambia',
                          category_supplied: 'Weighing Equipment',
                          lead_time_days: 7,
                          status: 'Active',
                        });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Supplier Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-12">
                      <div className="gwe-form-section-title mb-2">
                        {newSupplierForm.id
                          ? `Editing Supplier #${newSupplierForm.id}`
                          : 'Register New Equipment Supplier'}
                      </div>
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Supplier Company Name *"
                        value={newSupplierForm.name}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Contact Person"
                        value={newSupplierForm.contact_person || ''}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, contact_person: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="email"
                        className="gwe-flat-input w-100"
                        placeholder="Contact Email"
                        value={newSupplierForm.email || ''}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Phone"
                        value={newSupplierForm.phone || ''}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Country / Origin"
                        value={newSupplierForm.country || ''}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, country: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-1">
                      <input
                        type="number"
                        min="1"
                        className="gwe-flat-input w-100"
                        placeholder="Days"
                        title="Lead time in days"
                        value={newSupplierForm.lead_time_days}
                        onChange={(e) =>
                          setNewSupplierForm({
                            ...newSupplierForm,
                            lead_time_days: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="col-md-6">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Equipment / Categories Supplied"
                        value={newSupplierForm.category_supplied || ''}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, category_supplied: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <select
                        className="gwe-flat-select w-100"
                        value={newSupplierForm.status || 'Active'}
                        onChange={(e) =>
                          setNewSupplierForm({ ...newSupplierForm, status: e.target.value })
                        }
                      >
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="col-md-4 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-fill">
                        {newSupplierForm.id ? 'Save Supplier' : '+ Add Supplier'}
                      </button>
                      {newSupplierForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn secondary"
                          onClick={() =>
                            setNewSupplierForm({
                              id: null,
                              name: '',
                              contact_person: '',
                              email: '',
                              phone: '+260 97',
                              country: 'Zambia',
                              category_supplied: 'Weighing Equipment',
                              lead_time_days: 7,
                              status: 'Active',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Supplier &amp; Contact</th>
                          <th>Origin</th>
                          <th>Equipment Supplied</th>
                          <th>Lead Time</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(suppliersData?.suppliers || []).map((s) => (
                          <tr key={s.id}>
                            <td>
                              <strong>{s.name}</strong>
                              <small className="d-block text-muted">
                                {s.contact_person || 'Account Desk'} • {s.email} {s.phone ? `• ${s.phone}` : ''}
                              </small>
                            </td>
                            <td>{s.country}</td>
                            <td className="small">{s.category_supplied}</td>
                            <td>{s.lead_time_days} days</td>
                            <td>
                              <span
                                className={`gwe-status-tag ${
                                  (s.status || 'Active').toLowerCase() === 'inactive' ? 'is-danger' : 'is-paid'
                                }`}
                              >
                                {s.status || 'Active'}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewSupplierForm({
                                      id: s.id,
                                      name: s.name,
                                      contact_person: s.contact_person || '',
                                      email: s.email || '',
                                      phone: s.phone || '+260 97',
                                      country: s.country || 'Zambia',
                                      category_supplied: s.category_supplied || 'Weighing Equipment',
                                      lead_time_days: s.lead_time_days || 7,
                                      status: s.status || 'Active',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-btn-icon-square"
                                  title="Delete Supplier"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete supplier "${s.name}"?`)) return;
                                    try {
                                      await apiRequest(`/suppliers/${s.id}`, { method: 'DELETE' });
                                      showNotice(`Deleted supplier "${s.name}"`);
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Delete Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  <i className="far fa-trash-alt"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  6B. PURCHASE ORDERS (PO) & GOODS RECEIVED NOTES (Dedicated Page)
                  ============================================================ */}
              {activeTab === 'purchase-orders' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>
                        Purchase Orders (PO) &amp; Goods Received Notes (
                        {(suppliersData?.purchase_orders || []).length})
                      </h5>
                      <small>
                        Issue supplier purchase orders and mark deliveries received to automatically replenish warehouse stock
                      </small>
                    </div>
                  </div>

                  <form
                    className="row g-2 mb-4 p-3 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await apiRequest('/purchase-orders', {
                          method: 'POST',
                          body: JSON.stringify(newPOForm),
                        });
                        showNotice('Issued new Purchase Order');
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`PO Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-12">
                      <div className="gwe-form-section-title mb-2">Issue New Purchase Order (PO)</div>
                    </div>
                    <div className="col-md-3">
                      <select
                        className="gwe-flat-select w-100"
                        value={newPOForm.supplier_id}
                        onChange={(e) =>
                          setNewPOForm({ ...newPOForm, supplier_id: Number(e.target.value) })
                        }
                      >
                        {(suppliersData?.suppliers || []).map((s) => (
                          <option key={s.id} value={s.id}>
                            Supplier: {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-3">
                      <select
                        className="gwe-flat-select w-100"
                        value={newPOForm.product_id}
                        onChange={(e) =>
                          setNewPOForm({ ...newPOForm, product_id: Number(e.target.value) })
                        }
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku} — {p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-2">
                      <select
                        className="gwe-flat-select w-100"
                        value={newPOForm.warehouse_id}
                        onChange={(e) =>
                          setNewPOForm({ ...newPOForm, warehouse_id: Number(e.target.value) })
                        }
                      >
                        {(inventoryData?.warehouses || []).map((w) => (
                          <option key={w.id} value={w.id}>
                            Depot: {w.city} ({w.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-1">
                      <input
                        type="number"
                        min="1"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Qty"
                        value={newPOForm.qty}
                        onChange={(e) =>
                          setNewPOForm({ ...newPOForm, qty: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="col-md-1">
                      <input
                        type="date"
                        className="gwe-flat-input w-100"
                        value={newPOForm.expected_date}
                        onChange={(e) =>
                          setNewPOForm({ ...newPOForm, expected_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <button type="submit" className="gwe-solid-btn is-primary w-100">
                        + Issue PO
                      </button>
                    </div>
                  </form>

                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>PO Number</th>
                          <th>Supplier</th>
                          <th>Items Ordered</th>
                          <th>Warehouse</th>
                          <th>Status</th>
                          <th>Expected Date</th>
                          <th className="text-end">Total Cost (ZMW)</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(suppliersData?.purchase_orders || []).map((po) => (
                          <tr key={po.id}>
                            <td>
                              <strong>{po.po_number}</strong>
                            </td>
                            <td>{po.supplier_name}</td>
                            <td className="small">
                              {(po.items || []).map((it, idx) => (
                                <div key={idx}>
                                  <code>{it.sku || 'SKU'}</code> × {it.qty}
                                </div>
                              ))}
                            </td>
                            <td>{po.warehouse_name}</td>
                            <td>
                              <span
                                className={`gwe-status-tag ${
                                  po.status === 'received'
                                    ? 'is-paid'
                                    : po.status === 'cancelled'
                                    ? 'is-danger'
                                    : 'is-info'
                                }`}
                              >
                                {po.status}
                              </span>
                            </td>
                            <td>{po.expected_date}</td>
                            <td className="text-end">
                              <strong>{formatZMW(po.total_cost)}</strong>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                {po.status === 'ordered' && (
                                  <>
                                    <button
                                      type="button"
                                      className="gwe-action-btn is-green"
                                      onClick={async () => {
                                        if (!await confirmAction(`Receive goods (GRN) for ${po.po_number} and add stock to ${po.warehouse_name}?`)) return;
                                        try {
                                          await apiRequest(`/purchase-orders/${po.id}`, {
                                            method: 'PUT',
                                            body: JSON.stringify({ status: 'received' }),
                                          });
                                          showNotice(
                                            `Marked ${po.po_number} received (GRN) & replenished warehouse stock!`
                                          );
                                          loadAllAdminData();
                                        } catch (err) {
                                          showNotice(`GRN Error: ${err.message}`);
                                        }
                                      }}
                                    >
                                      ✓ Receive (GRN)
                                    </button>
                                    <button
                                      type="button"
                                      className="gwe-action-btn"
                                      onClick={async () => {
                                        if (!await confirmAction(`Cancel Purchase Order ${po.po_number}?`)) return;
                                        try {
                                          await apiRequest(`/purchase-orders/${po.id}`, {
                                            method: 'PUT',
                                            body: JSON.stringify({ status: 'cancelled' }),
                                          });
                                          showNotice(`Cancelled ${po.po_number}`);
                                          loadAllAdminData();
                                        } catch (err) {
                                          showNotice(`Cancel Error: ${err.message}`);
                                        }
                                      }}
                                    >
                                      Cancel
                                    </button>
                                  </>
                                )}
                                {po.status !== 'received' && (
                                  <button
                                    type="button"
                                    className="gwe-btn-icon-square"
                                    title="Delete Purchase Order"
                                    onClick={async () => {
                                      if (!await confirmAction(`Delete Purchase Order ${po.po_number}?`)) return;
                                      try {
                                        await apiRequest(`/purchase-orders/${po.id}`, {
                                          method: 'DELETE',
                                        });
                                        showNotice(`Deleted ${po.po_number}`);
                                        loadAllAdminData();
                                      } catch (err) {
                                        showNotice(`Delete Error: ${err.message}`);
                                      }
                                    }}
                                  >
                                    <i className="far fa-trash-alt"></i>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  7. ORDER MANAGEMENT & FULFILMENT (Section 8)
                  ============================================================ */}
              {activeTab === 'orders' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Order Management &amp; Fulfilment ({orders.length} Orders)</h5>
                      <small>
                        Manage order lifecycle, payment verification, ZRA tax invoices, packing slips &amp; courier tracking
                      </small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn"
                      onClick={() =>
                        handleExportCSV(
                          'GWE-Orders-Export.csv',
                          orders.map((o) => ({
                            Order_Number: o.order_number,
                            Customer: o.customer_name,
                            Company: o.customer_company,
                            City: o.delivery_city,
                            Subtotal_ZMW: o.subtotal,
                            VAT_16_ZMW: o.tax_amount,
                            Shipping_ZMW: o.shipping_fee,
                            Total_ZMW: o.total_amount,
                            Payment_Method: o.payment_method,
                            Payment_Status: o.payment_status,
                            Order_Status: o.order_status,
                          }))
                        )
                      }
                    >
                      <i className="fas fa-download me-1"></i> Export Orders CSV
                    </button>
                  </div>

                  <div className="gwe-shodai-filter-bar">
                    <div className="gwe-shodai-filter-col">
                      <label>Search Order Reference or Customer</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Order #, customer, company, phone..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    <div className="gwe-shodai-filter-col">
                      <label>Fulfilment Status</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All Order Statuses ({orders.length})</option>
                        <option value="Pending Payment">Pending Payment</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Processing">Processing</option>
                        <option value="Packed">Packed</option>
                        <option value="Ready for Dispatch">Ready for Dispatch</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                        <option value="Refunded">Refunded</option>
                      </select>
                    </div>
                    <div className="gwe-shodai-filter-col">
                      <label>Delivery Hub</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={orderHubFilter}
                        onChange={(e) => setOrderHubFilter(e.target.value)}
                      >
                        <option value="all">All Zambian Hubs</option>
                        <option value="Lusaka">Lusaka</option>
                        <option value="Kitwe">Kitwe</option>
                        <option value="Ndola">Ndola</option>
                        <option value="Choma">Choma</option>
                        <option value="Solwezi">Solwezi</option>
                      </select>
                    </div>
                  </div>

                  {(() => {
                    const filteredOrders = orders.filter((o) => {
                      if (statusFilter !== 'all' && o.order_status !== statusFilter) return false;
                      if (
                        orderHubFilter !== 'all' &&
                        !(o.delivery_city || '').toLowerCase().includes(orderHubFilter.toLowerCase())
                      )
                        return false;
                      if (
                        searchTerm &&
                        !`${o.order_number} ${o.customer_name} ${o.customer_company}`
                          .toLowerCase()
                          .includes(searchTerm.toLowerCase())
                      ) {
                        return false;
                      }
                      return true;
                    });
                    if (filteredOrders.length === 0) {
                      return (
                        <div className="gwe-empty-state">
                          <div className="gwe-empty-state-icon">
                            <i className="fas fa-shopping-bag"></i>
                          </div>
                          <h6>No matching orders found</h6>
                          <p>
                            Try clearing your search query or switching the fulfilment status filter to view all orders.
                          </p>
                          <button
                            type="button"
                            className="gwe-solid-btn is-primary"
                            onClick={() => {
                              setSearchTerm('');
                              setStatusFilter('all');
                            }}
                          >
                            Reset Filters
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div className="table-responsive">
                        <table className="gwe-table">
                          <thead>
                            <tr>
                              <th>Order Ref</th>
                              <th>Date</th>
                              <th>Customer / Company</th>
                              <th>City</th>
                              <th>Payment Method</th>
                              <th>Payment Status</th>
                              <th>Order Status</th>
                              <th className="text-end">Total (ZMW)</th>
                              <th className="text-end">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredOrders.map((o) => (
                              <tr key={o.id}>
                                <td>
                                  <strong>{o.order_number}</strong>
                                  <small className="d-block text-muted">{o.tracking_number}</small>
                                </td>
                                <td className="small">{o.created_at.slice(0, 10)}</td>
                                <td>
                                  <strong>{o.customer_name}</strong>
                                  <small className="d-block text-muted">{o.customer_company}</small>
                                </td>
                                <td>{o.delivery_city}</td>
                                <td>{o.payment_method}</td>
                                <td>
                                  <span
                                    className={`gwe-status-tag ${
                                      o.payment_status === 'Paid' ? 'is-paid' : 'is-pending'
                                    }`}
                                  >
                                    {o.payment_status}
                                  </span>
                                </td>
                                <td>
                                  <span className="gwe-status-tag is-info">{o.order_status}</span>
                                </td>
                                <td className="text-end">
                                  <strong>{formatZMW(o.total_amount)}</strong>
                                </td>
                                <td className="text-end">
                                  <button
                                    type="button"
                                    className="gwe-btn-edit-pill"
                                    onClick={() => setSelectedOrder(o)}
                                  >
                                    <i className="fas fa-file-invoice"></i> Manage
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* ============================================================
                  8. CUSTOMERS & CRM SEGMENTATION (Section 9)
                  ============================================================ */}
              {activeTab === 'customers' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Customer Management &amp; Corporate CRM ({customers.length} Accounts)</h5>
                      <small>
                        Track corporate buyers, ZRA TPINs, lifetime value (LTV), order count &amp; customer segments
                      </small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn"
                      onClick={() => handleExportCSV('GWE-Customers-CRM.csv', customers)}
                    >
                      Export Customers CSV
                    </button>
                  </div>

                  {/* Customer Segment Filter & Add Corporate Customer Form */}
                  <div className="gwe-shodai-filter-bar mb-3">
                    <div className="gwe-shodai-filter-col">
                      <label>Search Customer / Company / TPIN</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Search by name, company, email, city..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                      />
                    </div>
                    <div className="gwe-shodai-filter-col">
                      <label>Customer Segment</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={customerSegmentFilter}
                        onChange={(e) => setCustomerSegmentFilter(e.target.value)}
                      >
                        <option value="all">All Segments ({customers.length})</option>
                        <option value="High-Value">High-Value</option>
                        <option value="Returning">Returning</option>
                        <option value="New">New</option>
                      </select>
                    </div>
                  </div>

                  <form
                    className="row g-2 mb-3 p-2 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        if (newCustomerForm.id) {
                          await apiRequest(`/customers/${newCustomerForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newCustomerForm),
                          });
                          showNotice(`Updated customer "${newCustomerForm.company_name || newCustomerForm.full_name}"`);
                        } else {
                          await apiRequest('/customers', {
                            method: 'POST',
                            body: JSON.stringify(newCustomerForm),
                          });
                          showNotice('Added new customer account to CRM');
                        }
                        setNewCustomerForm({
                          id: null,
                          full_name: '',
                          company_name: '',
                          email: '',
                          phone: '+260 97',
                          city: 'Lusaka',
                          tpin: '',
                          customer_group: 'Corporate',
                          segment: 'New',
                        });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Customer Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-md-2">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Contact Name *"
                        value={newCustomerForm.full_name}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, full_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Company Name"
                        value={newCustomerForm.company_name}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, company_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="email"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Email *"
                        value={newCustomerForm.email}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Phone *"
                        value={newCustomerForm.phone}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="ZRA TPIN"
                        value={newCustomerForm.tpin}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, tpin: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="City (e.g. Lusaka)"
                        value={newCustomerForm.city}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, city: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <select
                        className="gwe-flat-select w-100"
                        value={newCustomerForm.customer_group}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, customer_group: e.target.value })
                        }
                      >
                        <option value="Corporate">Sector: Corporate</option>
                        <option value="Mining">Sector: Mining</option>
                        <option value="Agriculture">Sector: Agriculture</option>
                        <option value="Logistics">Sector: Logistics</option>
                        <option value="Retail">Sector: Retail</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <select
                        className="gwe-flat-select w-100"
                        value={newCustomerForm.segment}
                        onChange={(e) =>
                          setNewCustomerForm({ ...newCustomerForm, segment: e.target.value })
                        }
                      >
                        <option value="New">Segment: New</option>
                        <option value="Returning">Segment: Returning</option>
                        <option value="High-Value">Segment: High-Value</option>
                      </select>
                    </div>
                    <div className="col-md-4 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-grow-1">
                        {newCustomerForm.id ? 'Save Customer' : '+ Add Customer'}
                      </button>
                      {newCustomerForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            setNewCustomerForm({
                              id: null,
                              full_name: '',
                              company_name: '',
                              email: '',
                              phone: '+260 97',
                              city: 'Lusaka',
                              tpin: '',
                              customer_group: 'Corporate',
                              segment: 'New',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Contact &amp; Company</th>
                          <th>ZRA TPIN</th>
                          <th>Sector Group</th>
                          <th>Segment</th>
                          <th>City</th>
                          <th>Orders</th>
                          <th className="text-end">Avg Order Value</th>
                          <th className="text-end">Lifetime Value (LTV)</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customers
                          .filter((c) => {
                            if (
                              customerSegmentFilter !== 'all' &&
                              c.segment !== customerSegmentFilter
                            )
                              return false;
                            if (
                              searchTerm &&
                              !`${c.full_name} ${c.company_name} ${c.email} ${c.city} ${c.tpin}`
                                .toLowerCase()
                                .includes(searchTerm.toLowerCase())
                            )
                              return false;
                            return true;
                          })
                          .map((c) => (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.company_name || c.full_name}</strong>
                              <small className="d-block text-muted">
                                {c.full_name} • {c.email} • {c.phone}
                              </small>
                            </td>
                            <td>
                              <code>{c.tpin || 'N/A'}</code>
                            </td>
                            <td>{c.customer_group}</td>
                            <td>
                              <span className="gwe-status-tag is-info">{c.segment}</span>
                            </td>
                            <td>{c.city}</td>
                            <td>
                              <strong>{c.orders_count}</strong>
                            </td>
                            <td className="text-end">{formatZMW(c.average_order_value)}</td>
                            <td className="text-end">
                              <strong>{formatZMW(c.total_spent)}</strong>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewCustomerForm({
                                      id: c.id,
                                      full_name: c.full_name || '',
                                      company_name: c.company_name || '',
                                      email: c.email || '',
                                      phone: c.phone || '',
                                      city: c.city || 'Lusaka',
                                      tpin: c.tpin || '',
                                      customer_group: c.customer_group || 'Corporate',
                                      segment: c.segment || 'New',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete customer "${c.company_name || c.full_name}"?`)) return;
                                    try {
                                      await apiRequest(`/customers/${c.id}`, { method: 'DELETE' });
                                      showNotice(`Deleted customer "${c.company_name || c.full_name}"`);
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Delete Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  9A. PAYMENTS & LIPILA GATEWAY (Dedicated)
                  ============================================================ */}
              {activeTab === 'payments' && (
                <div>
                  {/* Lipila Payment Gateway Live Wallet & API Configuration Panel */}
                  <div className="row g-3 mb-4">
                    <div className="col-lg-5">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>
                              <i className="fas fa-wallet text-danger me-2"></i>
                              Lipila Merchant Wallet (Zambia)
                            </h5>
                            <small>
                              Environment: <code>{lipilaConfig?.base_url || 'https://api.lipila.dev'}</code>
                            </small>
                          </div>
                          <button
                            type="button"
                            className="gwe-action-btn"
                            onClick={async () => {
                              const bal = await apiRequest('/lipila/balance');
                              setLipilaBalance(bal);
                              showNotice('Refreshed Lipila merchant wallet balance');
                            }}
                          >
                            <i className="fas fa-sync-alt"></i> Refresh
                          </button>
                        </div>

                        <div className="gwe-kpi-tile is-hero-dark mb-3">
                          <span className="gwe-kpi-label">AVAILABLE LIPILA WALLET BALANCE</span>
                          <strong className="gwe-kpi-value">
                            {formatZMW(lipilaBalance?.data?.balance || 0)}
                          </strong>
                          <div className="gwe-kpi-bottom-row">
                            <span className="gwe-trend-pill up">
                              {lipilaConfig?.is_live_configured ? '● LIVE API CONNECTED' : '● SANDBOX SIMULATOR'}
                            </span>
                            <span className="small" style={{ color: '#cbd5e1' }}>
                              USSD: <code>{lipilaConfig?.ussd_template || '*488*488019*AMOUNT#'}</code>
                            </span>
                          </div>
                        </div>

                        <div className="small text-muted">
                          <div>
                            <strong>Supported Channels:</strong> MTN Money, Airtel Money, Zamtel Kwacha, Visa / Mastercard / Amex
                          </div>
                          <div className="mt-1">
                            <strong>Webhook Security:</strong> HMAC-SHA256 (<code>v1</code>) • 5-min Replay Protection • 24h Idempotency
                          </div>
                          <div className="mt-1">
                            <strong>API Key:</strong>{' '}
                            <code>{lipilaConfig?.api_key_masked || 'Not configured (using Sandbox Simulator)'}</code>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="col-lg-7">
                      <div className="gwe-panel h-100">
                        <div className="gwe-panel-header">
                          <div>
                            <h5>Lipila API Credentials &amp; Webhook Settings</h5>
                            <small>
                              Paste your Lipila Secret Key (<code>Lsk...</code>) from{' '}
                              <code>dashboard.lipila.dev</code> (Sandbox) or <code>dashboard.lipila.io</code> (Production)
                            </small>
                          </div>
                        </div>
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            try {
                              await apiRequest('/lipila/config', {
                                method: 'POST',
                                body: JSON.stringify(lipilaForm),
                              });
                              setLipilaForm((prev) => ({ ...prev, api_key: '', webhook_secret: '' }));
                              showNotice(`Saved Lipila Gateway configuration (${lipilaForm.environment})`);
                              loadAllAdminData();
                            } catch (err) {
                              showNotice(`Lipila Config Error: ${err.message}`);
                            }
                          }}
                        >
                          <div className="row g-2">
                            <div className="col-md-4">
                              <label className="small fw-bold d-block mb-1">Environment</label>
                              <select
                                className="gwe-flat-select w-100"
                                value={lipilaForm.environment}
                                onChange={(e) =>
                                  setLipilaForm({ ...lipilaForm, environment: e.target.value })
                                }
                              >
                                <option value="sandbox">Sandbox (api.lipila.dev)</option>
                                <option value="production">Production (blz.lipila.io)</option>
                              </select>
                            </div>
                            <div className="col-md-4">
                              <label className="small fw-bold d-block mb-1">
                                Lipila Secret Key (x-api-key){' '}
                                {lipilaConfig?.api_key_masked && (
                                  <span className="badge text-bg-success ms-1">Saved</span>
                                )}
                              </label>
                              <input
                                type="password"
                                className="gwe-flat-input w-100"
                                placeholder={
                                  lipilaConfig?.api_key_masked
                                    ? `Saved: ${lipilaConfig.api_key_masked} (leave blank to keep)`
                                    : 'Lsk_...'
                                }
                                value={lipilaForm.api_key}
                                onChange={(e) =>
                                  setLipilaForm({ ...lipilaForm, api_key: e.target.value })
                                }
                              />
                            </div>
                            <div className="col-md-4">
                              <label className="small fw-bold d-block mb-1">USSD Till Number</label>
                              <input
                                type="text"
                                className="gwe-flat-input w-100"
                                placeholder="19763"
                                value={lipilaForm.till_number}
                                onChange={(e) =>
                                  setLipilaForm({ ...lipilaForm, till_number: e.target.value })
                                }
                              />
                            </div>
                            <div className="col-md-6">
                              <label className="small fw-bold d-block mb-1">
                                Webhook Signing Secret (Base64 32-byte){' '}
                                {lipilaConfig?.webhook_secret_masked && (
                                  <span className="badge text-bg-success ms-1">Saved</span>
                                )}
                              </label>
                              <input
                                type="password"
                                className="gwe-flat-input w-100"
                                placeholder={
                                  lipilaConfig?.webhook_secret_masked
                                    ? `Saved: ${lipilaConfig.webhook_secret_masked} (leave blank to keep)`
                                    : 'From Lipila Settings → Webhooks'
                                }
                                value={lipilaForm.webhook_secret}
                                onChange={(e) =>
                                  setLipilaForm({ ...lipilaForm, webhook_secret: e.target.value })
                                }
                              />
                            </div>
                            <div className="col-md-6">
                              <label className="small fw-bold d-block mb-1">Webhook Callback URL</label>
                              <input
                                type="text"
                                className="gwe-flat-input w-100"
                                value={lipilaForm.callback_url}
                                onChange={(e) =>
                                  setLipilaForm({ ...lipilaForm, callback_url: e.target.value })
                                }
                              />
                            </div>
                            <div className="col-12 mt-2 d-flex justify-content-end">
                              <button type="submit" className="gwe-solid-btn is-primary">
                                <i className="fas fa-save"></i> Save Lipila Gateway Config
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    </div>
                  </div>

                  <div className="gwe-panel mb-4">
                    <div className="gwe-panel-header">
                      <h5>Payment Transactions &amp; Lipila Reconciliation</h5>
                    </div>
                    <div className="table-responsive">
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>Transaction Ref</th>
                            <th>Order #</th>
                            <th>Customer</th>
                            <th>Payment Gateway</th>
                            <th>Status</th>
                            <th>Verified By</th>
                            <th className="text-end">Amount (ZMW)</th>
                            <th className="text-end">Reconcile</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(paymentsData?.transactions || []).map((t) => (
                            <tr key={t.id}>
                              <td>
                                <code>{t.transaction_ref}</code>
                              </td>
                              <td>
                                <strong>{t.order_number}</strong>
                              </td>
                              <td>{t.customer_name}</td>
                              <td>{t.gateway}</td>
                              <td>
                                <span
                                  className={`gwe-status-tag ${
                                    t.status === 'Verified'
                                      ? 'is-paid'
                                      : t.status === 'Failed'
                                      ? 'is-danger'
                                      : 'is-pending'
                                  }`}
                                >
                                  {t.status}
                                </span>
                              </td>
                              <td className="small">{t.verified_by}</td>
                              <td className="text-end">
                                <strong>{formatZMW(t.amount)}</strong>
                              </td>
                              <td className="text-end">
                                {t.status === 'Pending' ? (
                                  <button
                                    type="button"
                                    className="gwe-btn-edit-pill"
                                    onClick={async () => {
                                      try {
                                        const res = await apiRequest('/lipila/simulate-callback', {
                                          method: 'POST',
                                          body: JSON.stringify({
                                            reference_id: t.transaction_ref,
                                            status: 'Successful',
                                          }),
                                        });
                                        showNotice(
                                          `HMAC Webhook Verified (${res.signature_preview}) — Order ${res.order_number} Confirmed!`
                                        );
                                        loadAllAdminData();
                                      } catch (err) {
                                        showNotice(`Webhook Error: ${err.message}`);
                                      }
                                    }}
                                  >
                                    <i className="fas fa-check-double"></i> Confirm via HMAC Webhook
                                  </button>
                                ) : (
                                  <span className="small text-muted">Settled</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  9B. REFUNDS & RETURNS MANAGEMENT (Dedicated)
                  ============================================================ */}
              {activeTab === 'refunds' && (
                <div>
                  <div className="gwe-panel mb-4">
                    <div className="gwe-panel-header">
                      <div>
                        <h5>Issue Customer Refund &amp; Inventory Restock</h5>
                        <small>Process full or partial ZMW refunds with optional warehouse restocking</small>
                      </div>
                    </div>
                    <form
                      className="row g-2 p-2 gwe-flat-box"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (
                          !await confirmAction(
                            `Issue refund of ${formatZMW(newRefundForm.amount)} for selected order?`
                          )
                        )
                          return;
                        try {
                          await apiRequest('/payments', {
                            method: 'POST',
                            body: JSON.stringify({
                              action: 'refund',
                              order_id: Number(newRefundForm.order_id),
                              amount: Number(newRefundForm.amount),
                              reason: newRefundForm.reason,
                              restock_items: newRefundForm.restock_items,
                            }),
                          });
                          setNewRefundForm({
                            order_id: '',
                            amount: '',
                            reason: 'Equipment returned — calibration mismatch',
                            restock_items: true,
                          });
                          showNotice('Issued refund & updated order ledger');
                          loadAllAdminData();
                        } catch (err) {
                          showNotice(`Refund Error: ${err.message}`);
                        }
                      }}
                    >
                      <div className="col-md-3">
                        <select
                          required
                          className="gwe-flat-select w-100"
                          value={newRefundForm.order_id}
                          onChange={(e) => {
                            const ord = orders.find((o) => String(o.id) === e.target.value);
                            const priorRefunded = (paymentsData?.refunds || [])
                              .filter((r) => String(r.order_id) === e.target.value)
                              .reduce((sum, r) => sum + Number(r.amount || 0), 0);
                            const remaining = ord
                              ? Math.max(0, Number((ord.total_amount - priorRefunded).toFixed(2)))
                              : '';
                            setNewRefundForm({
                              ...newRefundForm,
                              order_id: e.target.value,
                              amount: remaining,
                            });
                          }}
                        >
                          <option value="">Select Paid Order to Refund *</option>
                          {orders
                            .filter(
                              (o) =>
                                o.payment_status === 'Paid' ||
                                o.payment_status === 'Partially Refunded'
                            )
                            .map((o) => {
                              const prior = (paymentsData?.refunds || [])
                                .filter((r) => r.order_id === o.id)
                                .reduce((sum, r) => sum + Number(r.amount || 0), 0);
                              const rem = Math.max(0, o.total_amount - prior);
                              return (
                                <option key={o.id} value={o.id}>
                                  {o.order_number} — {o.customer_name} (Remaining: {formatZMW(rem)})
                                </option>
                              );
                            })}
                        </select>
                      </div>
                      <div className="col-md-2">
                        <input
                          type="number"
                          required
                          min="1"
                          step="0.01"
                          className="gwe-flat-input w-100"
                          placeholder="Amount (ZMW) *"
                          value={newRefundForm.amount}
                          onChange={(e) =>
                            setNewRefundForm({ ...newRefundForm, amount: e.target.value })
                          }
                        />
                      </div>
                      <div className="col-md-4">
                        <input
                          type="text"
                          required
                          className="gwe-flat-input w-100"
                          placeholder="Refund Reason *"
                          value={newRefundForm.reason}
                          onChange={(e) =>
                            setNewRefundForm({ ...newRefundForm, reason: e.target.value })
                          }
                        />
                      </div>
                      <div className="col-md-1 d-flex align-items-center">
                        <label className="small d-flex align-items-center gap-1 mb-0">
                          <input
                            type="checkbox"
                            checked={newRefundForm.restock_items}
                            onChange={(e) =>
                              setNewRefundForm({ ...newRefundForm, restock_items: e.target.checked })
                            }
                          />
                          Restock
                        </label>
                      </div>
                      <div className="col-md-2">
                        <button type="submit" className="gwe-solid-btn is-primary w-100">
                          Issue Refund
                        </button>
                      </div>
                    </form>
                  </div>

                  <div className="gwe-panel">
                    <div className="gwe-panel-header">
                      <h5>Refund Records &amp; Restocking Ledger ({(paymentsData?.refunds || []).length})</h5>
                      {(paymentsData?.refunds || []).length > 0 && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            handleExportCSV('GWE-Refunds-Ledger.csv', paymentsData?.refunds || [])
                          }
                        >
                          Export Refunds CSV
                        </button>
                      )}
                    </div>
                    {(paymentsData?.refunds || []).length === 0 ? (
                      <p className="text-muted small mb-0">
                        No refunds issued yet. Use the form above or any order drawer to issue a full or partial refund.
                      </p>
                    ) : (
                      <div className="table-responsive">
                        <table className="gwe-table">
                          <thead>
                            <tr>
                              <th>Refund #</th>
                              <th>Order #</th>
                              <th>Customer</th>
                              <th>Reason</th>
                              <th>Restock</th>
                              <th>Processed By</th>
                              <th>Date</th>
                              <th>Status</th>
                              <th className="text-end">Amount (ZMW)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paymentsData.refunds.map((r) => (
                              <tr key={r.id}>
                                <td>
                                  <code>{r.refund_number}</code>
                                </td>
                                <td>{r.order_number}</td>
                                <td>{r.customer_name}</td>
                                <td className="small">{r.reason}</td>
                                <td>
                                  <span className={`gwe-status-tag ${r.restock_items ? 'is-paid' : 'is-pending'}`}>
                                    {r.restock_items ? 'Restocked' : 'No Restock'}
                                  </span>
                                </td>
                                <td className="small">{r.processed_by || 'Accountant'}</td>
                                <td className="small">{(r.created_at || '').slice(0, 10)}</td>
                                <td>
                                  <span className="gwe-status-tag is-info">{r.status}</span>
                                </td>
                                <td className="text-end">
                                  <strong>{formatZMW(r.amount)}</strong>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================
                  10. SHIPPING & DELIVERY ZONES (Section 15)
                  ============================================================ */}
              {activeTab === 'shipping' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <h5>Zambia Shipping Zones, Delivery Rates &amp; Branch Pickup</h5>
                  </div>
                  <form
                    className="row g-2 mb-3 p-2 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        if (newShippingZoneForm.id) {
                          await apiRequest(`/shipping/zones/${newShippingZoneForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newShippingZoneForm),
                          });
                          showNotice(`Updated shipping zone "${newShippingZoneForm.zone_name}"`);
                        } else {
                          await apiRequest('/shipping/zones', {
                            method: 'POST',
                            body: JSON.stringify(newShippingZoneForm),
                          });
                          showNotice('Added new shipping zone');
                        }
                        setNewShippingZoneForm({
                          id: null,
                          zone_name: '',
                          provinces_covered: '',
                          method_name: 'GWE Regional Freight',
                          flat_rate_zmw: 450,
                          free_shipping_threshold_zmw: 40000,
                          estimated_days: '2–3 Business Days',
                        });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Shipping Zone Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-md-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Zone Name (e.g. Eastern Province) *"
                        value={newShippingZoneForm.zone_name}
                        onChange={(e) =>
                          setNewShippingZoneForm({ ...newShippingZoneForm, zone_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Cities Covered (Chipata, Petauke)"
                        value={newShippingZoneForm.provinces_covered}
                        onChange={(e) =>
                          setNewShippingZoneForm({
                            ...newShippingZoneForm,
                            provinces_covered: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="number"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Flat Rate (ZMW)"
                        value={newShippingZoneForm.flat_rate_zmw}
                        onChange={(e) =>
                          setNewShippingZoneForm({
                            ...newShippingZoneForm,
                            flat_rate_zmw: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Lead Time"
                        value={newShippingZoneForm.estimated_days}
                        onChange={(e) =>
                          setNewShippingZoneForm({
                            ...newShippingZoneForm,
                            estimated_days: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="col-md-2 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-grow-1">
                        {newShippingZoneForm.id ? 'Save' : '+ Add Zone'}
                      </button>
                      {newShippingZoneForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            setNewShippingZoneForm({
                              id: null,
                              zone_name: '',
                              provinces_covered: '',
                              method_name: 'GWE Regional Freight',
                              flat_rate_zmw: 450,
                              free_shipping_threshold_zmw: 40000,
                              estimated_days: '2–3 Business Days',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Zone Name</th>
                          <th>Provinces / Cities Covered</th>
                          <th>Method</th>
                          <th>Flat Rate</th>
                          <th>Free Shipping Threshold</th>
                          <th>Lead Time</th>
                          <th>Branch Pickup</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shippingZones.map((z) => (
                          <tr key={z.id}>
                            <td>
                              <strong>{z.zone_name}</strong>
                            </td>
                            <td>{z.provinces_covered}</td>
                            <td>{z.method_name}</td>
                            <td>
                              <strong>{formatZMW(z.flat_rate_zmw)}</strong>
                            </td>
                            <td>
                              {z.free_shipping_threshold_zmw
                                ? formatZMW(z.free_shipping_threshold_zmw)
                                : 'Standard Freight'}
                            </td>
                            <td>{z.estimated_days}</td>
                            <td>
                              {z.pickup_available ? (
                                <span className="gwe-status-tag is-paid">
                                  Available ({z.pickup_address})
                                </span>
                              ) : (
                                <span className="gwe-status-tag is-pending">Delivery Only</span>
                              )}
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewShippingZoneForm({
                                      id: z.id,
                                      zone_name: z.zone_name || '',
                                      provinces_covered: z.provinces_covered || '',
                                      method_name: z.method_name || 'GWE Regional Freight',
                                      flat_rate_zmw: z.flat_rate_zmw || 0,
                                      free_shipping_threshold_zmw: z.free_shipping_threshold_zmw || 0,
                                      estimated_days: z.estimated_days || '',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete shipping zone "${z.zone_name}"?`)) return;
                                    try {
                                      await apiRequest(`/shipping/zones/${z.id}`, { method: 'DELETE' });
                                      showNotice(`Deleted shipping zone "${z.zone_name}"`);
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Delete Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  11. PROMOTIONS, COUPONS, CAMPAIGNS, NEWSLETTER, ABANDONED CARTS
                  ============================================================ */}
              {/* ============================================================
                  11A. PROMOTIONS & AUTOMATIC DISCOUNTS (Dedicated CRUD)
                  ============================================================ */}
              {activeTab === 'promotions' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Promotional Rules &amp; Product-Specific Discounts ({(marketingData?.promotions || []).length})</h5>
                      <small>Select the exact products (or category fallback) to promote with automatic checkout discounts</small>
                    </div>
                  </div>
                  <form
                    className="row g-2 mb-3 p-3 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        const payload = {
                          ...newPromoForm,
                          eligible_category:
                            (newPromoForm.eligible_product_ids || []).length > 0
                              ? `${newPromoForm.eligible_product_ids.length} Selected Product(s)`
                              : newPromoForm.eligible_category || 'All',
                        };
                        if (newPromoForm.id) {
                          await apiRequest(`/marketing/promotion/${newPromoForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(payload),
                          });
                          showNotice(`Updated promotion "${newPromoForm.name}"`);
                        } else {
                          await apiRequest('/marketing', {
                            method: 'POST',
                            body: JSON.stringify({ kind: 'promotion', ...payload }),
                          });
                          showNotice(`Created promotion "${newPromoForm.name}"`);
                        }
                        setNewPromoForm({
                          id: null,
                          name: '',
                          description: '',
                          promo_type: 'percentage',
                          discount_value: 10,
                          min_purchase_zmw: 0,
                          eligible_category: 'All',
                          eligible_product_ids: [],
                          start_date: new Date().toISOString().slice(0, 10),
                          end_date: '2027-03-31',
                          status: 'Active',
                        });
                        setPromoProductSearch('');
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Promotion Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-md-4">
                      <label className="small fw-bold d-block mb-1">Promotion Name *</label>
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="e.g. Weighbridge Q4 Promo"
                        value={newPromoForm.name}
                        onChange={(e) => setNewPromoForm({ ...newPromoForm, name: e.target.value })}
                      />
                    </div>
                    <div className="col-md-2">
                      <label className="small fw-bold d-block mb-1">Discount Type</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={newPromoForm.promo_type}
                        onChange={(e) => setNewPromoForm({ ...newPromoForm, promo_type: e.target.value })}
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed (ZMW)</option>
                      </select>
                    </div>
                    <div className="col-md-2">
                      <label className="small fw-bold d-block mb-1">Value</label>
                      <input
                        type="number"
                        required
                        min="0.01"
                        step="0.01"
                        className="gwe-flat-input w-100"
                        placeholder="Discount Value"
                        value={newPromoForm.discount_value}
                        onChange={(e) =>
                          setNewPromoForm({ ...newPromoForm, discount_value: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <label className="small fw-bold d-block mb-1">Min Purchase (ZMW)</label>
                      <input
                        type="number"
                        min="0"
                        className="gwe-flat-input w-100"
                        value={newPromoForm.min_purchase_zmw}
                        onChange={(e) =>
                          setNewPromoForm({ ...newPromoForm, min_purchase_zmw: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <label className="small fw-bold d-block mb-1">Status</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={newPromoForm.status}
                        onChange={(e) => setNewPromoForm({ ...newPromoForm, status: e.target.value })}
                      >
                        <option value="Active">Active</option>
                        <option value="Paused">Paused</option>
                      </select>
                    </div>

                    <div className="col-md-4">
                      <label className="small fw-bold d-block mb-1">Category Fallback (if no products picked)</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={newPromoForm.eligible_category}
                        onChange={(e) =>
                          setNewPromoForm({ ...newPromoForm, eligible_category: e.target.value })
                        }
                      >
                        <option value="All">All Categories</option>
                        {(categories || []).map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-2">
                      <label className="small fw-bold d-block mb-1">Start Date</label>
                      <input
                        type="date"
                        className="gwe-flat-input w-100"
                        value={newPromoForm.start_date || ''}
                        onChange={(e) => setNewPromoForm({ ...newPromoForm, start_date: e.target.value })}
                      />
                    </div>
                    <div className="col-md-2">
                      <label className="small fw-bold d-block mb-1">End Date</label>
                      <input
                        type="date"
                        className="gwe-flat-input w-100"
                        value={newPromoForm.end_date || ''}
                        onChange={(e) => setNewPromoForm({ ...newPromoForm, end_date: e.target.value })}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="small fw-bold d-block mb-1">Description</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Optional internal / promo note"
                        value={newPromoForm.description}
                        onChange={(e) => setNewPromoForm({ ...newPromoForm, description: e.target.value })}
                      />
                    </div>

                    {/* Product Picker */}
                    <div className="col-12 mt-2">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                        <label className="small fw-bold mb-0">
                          Select Products to Promote ({(newPromoForm.eligible_product_ids || []).length} selected)
                        </label>
                        <div className="d-flex align-items-center gap-2">
                          <input
                            type="text"
                            className="gwe-flat-input"
                            style={{ width: '210px', padding: '4px 8px', fontSize: '12px' }}
                            placeholder="Search products by name/SKU..."
                            value={promoProductSearch}
                            onChange={(e) => setPromoProductSearch(e.target.value)}
                          />
                          {(newPromoForm.eligible_product_ids || []).length > 0 && (
                            <button
                              type="button"
                              className="gwe-solid-btn"
                              style={{ padding: '4px 10px', fontSize: '12px' }}
                              onClick={() => setNewPromoForm({ ...newPromoForm, eligible_product_ids: [] })}
                            >
                              Clear Selection
                            </button>
                          )}
                        </div>
                      </div>
                      <div
                        className="p-2 border rounded"
                        style={{ maxHeight: '170px', overflowY: 'auto', background: 'rgba(15,23,42,0.35)' }}
                      >
                        <div className="row g-1">
                          {(products || [])
                            .filter((prod) => {
                              const q = promoProductSearch.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                (prod.name || '').toLowerCase().includes(q) ||
                                (prod.sku || '').toLowerCase().includes(q)
                              );
                            })
                            .map((prod) => {
                              const checked = (newPromoForm.eligible_product_ids || []).includes(prod.id);
                              return (
                                <div key={prod.id} className="col-md-4 col-sm-6">
                                  <label
                                    className="d-flex align-items-center gap-2 p-1 rounded small"
                                    style={{
                                      cursor: 'pointer',
                                      background: checked ? 'rgba(220,38,38,0.18)' : 'transparent',
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={(e) => {
                                        const curr = newPromoForm.eligible_product_ids || [];
                                        const next = e.target.checked
                                          ? [...curr, prod.id]
                                          : curr.filter((id) => id !== prod.id);
                                        setNewPromoForm({ ...newPromoForm, eligible_product_ids: next });
                                      }}
                                    />
                                    <span className="text-truncate" title={`${prod.name} (${formatZMW(prod.sale_price || prod.regular_price || prod.price || 0)})`}>
                                      <strong>{prod.name}</strong>{' '}
                                      <span className="text-muted">({formatZMW(prod.sale_price || prod.regular_price || prod.price || 0)})</span>
                                    </span>
                                  </label>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    </div>

                    <div className="col-12 d-flex justify-content-end gap-2 mt-2">
                      {newPromoForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            setNewPromoForm({
                              id: null,
                              name: '',
                              description: '',
                              promo_type: 'percentage',
                              discount_value: 10,
                              min_purchase_zmw: 0,
                              eligible_category: 'All',
                              eligible_product_ids: [],
                              start_date: new Date().toISOString().slice(0, 10),
                              end_date: '2027-03-31',
                              status: 'Active',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                      <button type="submit" className="gwe-solid-btn is-primary">
                        {newPromoForm.id ? 'Save Promotion Changes' : '+ Add Product Promotion'}
                      </button>
                    </div>
                  </form>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Promotion Name</th>
                          <th>Discount</th>
                          <th>Promoted Products / Category</th>
                          <th>Period</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marketingData?.promotions || []).map((p) => (
                          <tr key={p.id}>
                            <td>
                              <strong>{p.name}</strong>
                              <small className="d-block text-muted">{p.description || 'Automatic checkout discount'}</small>
                            </td>
                            <td>
                              <strong>
                                {p.promo_type === 'percentage' ? `${p.discount_value}%` : formatZMW(p.discount_value)}
                              </strong>
                              {p.min_purchase_zmw > 0 && (
                                <small className="d-block text-muted">Min {formatZMW(p.min_purchase_zmw)}</small>
                              )}
                            </td>
                            <td>
                              {(p.eligible_product_names || []).length > 0 ? (
                                <div className="d-flex flex-wrap gap-1">
                                  {p.eligible_product_names.slice(0, 3).map((pn, idx) => (
                                    <span key={idx} className="badge bg-dark border border-secondary">
                                      {pn}
                                    </span>
                                  ))}
                                  {p.eligible_product_names.length > 3 && (
                                    <span className="badge bg-danger">
                                      +{p.eligible_product_names.length - 3} more
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span>{p.eligible_category || 'All'}</span>
                              )}
                            </td>
                            <td className="small">
                              {p.start_date || '—'} → {p.end_date || '—'}
                            </td>
                            <td>
                              <span className={`gwe-status-tag ${p.status === 'Active' ? 'is-paid' : 'is-pending'}`}>
                                {p.status}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewPromoForm({
                                      id: p.id,
                                      name: p.name || '',
                                      description: p.description || '',
                                      promo_type: p.promo_type || 'percentage',
                                      discount_value: p.discount_value || 10,
                                      min_purchase_zmw: p.min_purchase_zmw || 0,
                                      eligible_category: p.eligible_category || 'All',
                                      eligible_product_ids: p.eligible_product_ids || [],
                                      start_date: p.start_date || '',
                                      end_date: p.end_date || '',
                                      status: p.status || 'Active',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete promotion "${p.name}"?`)) return;
                                    await apiRequest(`/marketing/promotion/${p.id}`, { method: 'DELETE' });
                                    showNotice(`Deleted promotion "${p.name}"`);
                                    loadAllAdminData();
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  11B. COUPON CODES (Dedicated CRUD)
                  ============================================================ */}
              {activeTab === 'coupons' && (
                <div className="row g-3">
                  <div className="col-lg-8">
                    <div className="gwe-panel h-100">
                      <div className="gwe-panel-header">
                        <h5>Active Coupon Codes ({(marketingData?.coupons || []).length})</h5>
                      </div>
                      <div className="table-responsive">
                        <table className="gwe-table">
                          <thead>
                            <tr>
                              <th>Code</th>
                              <th>Description</th>
                              <th>Type &amp; Value</th>
                              <th>Min Order</th>
                              <th>Usage</th>
                              <th>Total Discount</th>
                              <th className="text-end">Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(marketingData?.coupons || []).map((cp) => (
                              <tr key={cp.id}>
                                <td>
                                  <code className="fw-bold text-danger">{cp.code}</code>
                                </td>
                                <td className="small">{cp.description}</td>
                                <td>
                                  <strong>
                                    {cp.discount_type === 'percentage'
                                      ? `${cp.discount_value}%`
                                      : cp.discount_type === 'free_shipping'
                                      ? 'Free Shipping'
                                      : formatZMW(cp.discount_value)}
                                  </strong>
                                </td>
                                <td>{formatZMW(cp.min_order_zmw)}</td>
                                <td>
                                  {cp.used_count} / {cp.usage_limit}
                                </td>
                                <td>
                                  <strong>{formatZMW(cp.total_discount_given_zmw)}</strong>
                                </td>
                                <td className="text-end">
                                  <div className="d-inline-flex gap-1">
                                    <button
                                      type="button"
                                      className="gwe-btn-edit-pill"
                                      title="Copy code for social media or posters"
                                      onClick={() => {
                                        const discountLabel =
                                          cp.discount_type === 'percentage'
                                            ? `${cp.discount_value}% OFF`
                                            : cp.discount_type === 'free_shipping'
                                              ? 'FREE SHIPPING'
                                              : `${formatZMW(cp.discount_value)} OFF`;
                                        navigator.clipboard?.writeText(
                                          `Use code ${cp.code} for ${discountLabel} at https://globalweighingzm.com/shop`
                                        );
                                        showNotice(`Copied social/poster promo snippet for ${cp.code}`);
                                      }}
                                    >
                                      <i className="fas fa-copy"></i> Share
                                    </button>
                                    <button
                                      type="button"
                                      className="gwe-btn-edit-pill"
                                      onClick={() =>
                                        setNewCouponForm({
                                          id: cp.id,
                                          code: cp.code || '',
                                          description: cp.description || '',
                                          discount_type: cp.discount_type || 'percentage',
                                          discount_value: cp.discount_value || 10,
                                          min_order_zmw: cp.min_order_zmw || 0,
                                          usage_limit: cp.usage_limit || 100,
                                          start_date: cp.start_date || '',
                                          expiry_date: cp.expiry_date || '',
                                          is_active: cp.is_active !== false,
                                        })
                                      }
                                    >
                                      <i className="fas fa-pen"></i> Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="gwe-action-btn text-danger"
                                      onClick={async () => {
                                        if (!await confirmAction(`Delete coupon "${cp.code}"?`)) return;
                                        await apiRequest(`/marketing/coupon/${cp.id}`, { method: 'DELETE' });
                                        showNotice(`Deleted coupon "${cp.code}"`);
                                        loadAllAdminData();
                                      }}
                                    >
                                      <i className="fas fa-trash"></i>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  <div className="col-lg-4">
                    <div className="gwe-panel h-100">
                      <div className="gwe-panel-header">
                        <h5>{newCouponForm.id ? `Edit Coupon (${newCouponForm.code})` : 'Create New Coupon Code'}</h5>
                      </div>
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          try {
                            if (newCouponForm.id) {
                              await apiRequest(`/marketing/coupon/${newCouponForm.id}`, {
                                method: 'PUT',
                                body: JSON.stringify(newCouponForm),
                              });
                              showNotice(`Updated coupon ${newCouponForm.code}`);
                            } else {
                              await apiRequest('/marketing', {
                                method: 'POST',
                                body: JSON.stringify({ kind: 'coupon', ...newCouponForm }),
                              });
                              showNotice('Created new coupon code');
                            }
                            setNewCouponForm({
                              id: null,
                              code: '',
                              description: '',
                              discount_type: 'percentage',
                              discount_value: 10,
                              min_order_zmw: 5000,
                              usage_limit: 100,
                              start_date: new Date().toISOString().slice(0, 10),
                              expiry_date: '2027-06-30',
                              is_active: true,
                            });
                            loadAllAdminData();
                          } catch (err) {
                            showNotice(`Coupon Error: ${err.message}`);
                          }
                        }}
                      >
                        <div className="mb-2">
                          <label className="small fw-bold d-block mb-1">Coupon Code *</label>
                          <input
                            type="text"
                            required
                            className="gwe-flat-input w-100"
                            placeholder="e.g. HARVEST15"
                            value={newCouponForm.code}
                            onChange={(e) =>
                              setNewCouponForm({
                                ...newCouponForm,
                                code: e.target.value.toUpperCase(),
                              })
                            }
                          />
                        </div>
                        <div className="mb-2">
                          <label className="small fw-bold d-block mb-1">Description</label>
                          <input
                            type="text"
                            className="gwe-flat-input w-100"
                            placeholder="15% Off Harvest Scales"
                            value={newCouponForm.description}
                            onChange={(e) =>
                              setNewCouponForm({
                                ...newCouponForm,
                                description: e.target.value,
                              })
                            }
                          />
                        </div>
                        <div className="row g-2 mb-2">
                          <div className="col-6">
                            <label className="small fw-bold d-block mb-1">Type</label>
                            <select
                              className="gwe-flat-select w-100"
                              value={newCouponForm.discount_type}
                              onChange={(e) =>
                                setNewCouponForm({
                                  ...newCouponForm,
                                  discount_type: e.target.value,
                                })
                              }
                            >
                              <option value="percentage">Percentage (%)</option>
                              <option value="fixed">Fixed (ZMW)</option>
                              <option value="free_shipping">Free Shipping</option>
                            </select>
                          </div>
                          <div className="col-6">
                            <label className="small fw-bold d-block mb-1">Value</label>
                            <input
                              type="number"
                              className="gwe-flat-input w-100"
                              value={newCouponForm.discount_value}
                              onChange={(e) =>
                                setNewCouponForm({
                                  ...newCouponForm,
                                  discount_value: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                        </div>
                        <div className="row g-2 mb-2">
                          <div className="col-6">
                            <label className="small fw-bold d-block mb-1">Min Order (ZMW)</label>
                            <input
                              type="number"
                              min="0"
                              className="gwe-flat-input w-100"
                              value={newCouponForm.min_order_zmw}
                              onChange={(e) =>
                                setNewCouponForm({
                                  ...newCouponForm,
                                  min_order_zmw: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                          <div className="col-6">
                            <label className="small fw-bold d-block mb-1">Usage Limit</label>
                            <input
                              type="number"
                              min="1"
                              className="gwe-flat-input w-100"
                              value={newCouponForm.usage_limit ?? 100}
                              onChange={(e) =>
                                setNewCouponForm({
                                  ...newCouponForm,
                                  usage_limit: Number(e.target.value),
                                })
                              }
                            />
                          </div>
                        </div>
                        <div className="row g-2 mb-3">
                          <div className="col-6">
                            <label className="small fw-bold d-block mb-1">Start Date</label>
                            <input
                              type="date"
                              className="gwe-flat-input w-100"
                              value={newCouponForm.start_date || ''}
                              onChange={(e) =>
                                setNewCouponForm({ ...newCouponForm, start_date: e.target.value })
                              }
                            />
                          </div>
                          <div className="col-6">
                            <label className="small fw-bold d-block mb-1">Expiry Date</label>
                            <input
                              type="date"
                              className="gwe-flat-input w-100"
                              value={newCouponForm.expiry_date || ''}
                              onChange={(e) =>
                                setNewCouponForm({ ...newCouponForm, expiry_date: e.target.value })
                              }
                            />
                          </div>
                        </div>
                        <div className="d-flex gap-2">
                          <button type="submit" className="gwe-solid-btn is-primary flex-grow-1">
                            {newCouponForm.id ? 'Save Coupon Changes' : 'Save & Activate Coupon'}
                          </button>
                          {newCouponForm.id && (
                            <button
                              type="button"
                              className="gwe-solid-btn"
                              onClick={() =>
                                setNewCouponForm({
                                  id: null,
                                  code: '',
                                  description: '',
                                  discount_type: 'percentage',
                                  discount_value: 10,
                                  min_order_zmw: 5000,
                                  usage_limit: 100,
                                  start_date: new Date().toISOString().slice(0, 10),
                                  expiry_date: '2027-06-30',
                                  is_active: true,
                                })
                              }
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </form>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  11C. MARKETING CAMPAIGNS & ATTRIBUTION (Dedicated CRUD)
                  ============================================================ */}
              {activeTab === 'campaigns' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <h5>Marketing Campaigns &amp; Attribution ({(marketingData?.campaigns || []).length})</h5>
                  </div>
                  <form
                    className="row g-2 mb-3 p-3 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        if (newCampaignForm.id) {
                          await apiRequest(`/marketing/campaign/${newCampaignForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newCampaignForm),
                          });
                          showNotice(`Updated campaign "${newCampaignForm.name}"`);
                        } else {
                          await apiRequest('/marketing', {
                            method: 'POST',
                            body: JSON.stringify({ kind: 'campaign', ...newCampaignForm }),
                          });
                          showNotice('Created new marketing campaign');
                        }
                        setNewCampaignForm({
                          id: null,
                          name: '',
                          target_categories: '',
                          discount_summary: '',
                          budget_zmw: 25000,
                          start_date: new Date().toISOString().slice(0, 10),
                          end_date: '2027-03-31',
                          status: 'Active',
                        });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Campaign Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Campaign Name *</label>
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="e.g. Mining Scale Q4 Drive"
                        value={newCampaignForm.name}
                        onChange={(e) =>
                          setNewCampaignForm({ ...newCampaignForm, name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Target Categories</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={newCampaignForm.target_categories}
                        onChange={(e) =>
                          setNewCampaignForm({
                            ...newCampaignForm,
                            target_categories: e.target.value,
                          })
                        }
                      >
                        <option value="">All Categories</option>
                        {(categories || []).map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                        <option value="Weighbridges & Industrial">Weighbridges &amp; Industrial</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Offer Summary</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="e.g. 10% Corporate Fleet Discount"
                        value={newCampaignForm.discount_summary}
                        onChange={(e) =>
                          setNewCampaignForm({
                            ...newCampaignForm,
                            discount_summary: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Budget (ZMW)</label>
                      <input
                        type="number"
                        min="0"
                        className="gwe-flat-input w-100"
                        value={newCampaignForm.budget_zmw}
                        onChange={(e) =>
                          setNewCampaignForm({
                            ...newCampaignForm,
                            budget_zmw: Number(e.target.value),
                          })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Offer Start Date</label>
                      <input
                        type="date"
                        className="gwe-flat-input w-100"
                        value={newCampaignForm.start_date || ''}
                        onChange={(e) =>
                          setNewCampaignForm({ ...newCampaignForm, start_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Offer End Date</label>
                      <input
                        type="date"
                        className="gwe-flat-input w-100"
                        value={newCampaignForm.end_date || ''}
                        onChange={(e) =>
                          setNewCampaignForm({ ...newCampaignForm, end_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="small fw-bold d-block mb-1">Status</label>
                      <select
                        className="gwe-flat-select w-100"
                        value={newCampaignForm.status}
                        onChange={(e) =>
                          setNewCampaignForm({ ...newCampaignForm, status: e.target.value })
                        }
                      >
                        <option value="Active">Active</option>
                        <option value="Scheduled">Scheduled</option>
                        <option value="Paused">Paused</option>
                        <option value="Ended">Ended</option>
                      </select>
                    </div>
                    <div className="col-md-3 d-flex align-items-end gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-grow-1">
                        {newCampaignForm.id ? 'Save Campaign' : '+ Launch Campaign'}
                      </button>
                      {newCampaignForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            setNewCampaignForm({
                              id: null,
                              name: '',
                              target_categories: '',
                              discount_summary: '',
                              budget_zmw: 25000,
                              start_date: new Date().toISOString().slice(0, 10),
                              end_date: '2027-03-31',
                              status: 'Active',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Campaign Name</th>
                          <th>Target Categories</th>
                          <th>Offer Summary</th>
                          <th>Period</th>
                          <th>Impressions / Clicks</th>
                          <th className="text-end">Attributed Revenue</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marketingData?.campaigns || []).map((c) => (
                          <tr key={c.id}>
                            <td>
                              <strong>{c.name}</strong>
                              <small className="d-block text-muted">{c.description}</small>
                            </td>
                            <td>{c.target_categories}</td>
                            <td className="small">{c.discount_summary}</td>
                            <td className="small">
                              {c.start_date} → {c.end_date}
                            </td>
                            <td>
                              {c.impressions.toLocaleString()} impr / {c.clicks.toLocaleString()}{' '}
                              clicks ({c.conversions} conv)
                            </td>
                            <td className="text-end">
                              <strong>{formatZMW(c.revenue_zmw)}</strong>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  title="Copy campaign tracking link for social posts & ads"
                                  onClick={() => {
                                    const link = `https://globalweighingzm.com/shop?campaign=${c.id}`;
                                    navigator.clipboard?.writeText(link);
                                    showNotice(`Copied tracking link: ${link}`);
                                  }}
                                >
                                  <i className="fas fa-link"></i> Track Link
                                </button>
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewCampaignForm({
                                      id: c.id,
                                      name: c.name || '',
                                      target_categories: c.target_categories || '',
                                      discount_summary: c.discount_summary || '',
                                      budget_zmw: c.budget_zmw || 25000,
                                      start_date: c.start_date || '',
                                      end_date: c.end_date || '',
                                      status: c.status || 'Active',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete campaign "${c.name}"?`)) return;
                                    await apiRequest(`/marketing/campaign/${c.id}`, { method: 'DELETE' });
                                    showNotice(`Deleted campaign "${c.name}"`);
                                    loadAllAdminData();
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  11D. CORPORATE NEWSLETTER SUBSCRIBERS (Dedicated CRUD)
                  ============================================================ */}
              {activeTab === 'newsletter' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Corporate Newsletter Subscribers ({(marketingData?.subscribers || []).length})</h5>
                      <small>Manage B2B procurement mailing lists for mining, agriculture &amp; retail buyers</small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn"
                      onClick={() =>
                        handleExportCSV('GWE-Newsletter-Subscribers.csv', marketingData?.subscribers || [])
                      }
                    >
                      Export Subscribers CSV
                    </button>
                  </div>

                  {/* Send Newsletter Broadcast Bar */}
                  <form
                    className="row g-2 mb-3 p-2 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!broadcastForm.subject.trim() || !broadcastForm.message.trim()) return;
                      try {
                        const res = await apiRequest('/marketing/broadcast', {
                          method: 'POST',
                          body: JSON.stringify(broadcastForm),
                        });
                        showNotice(
                          `Broadcast "${res.subject}" sent to ${res.recipients_count} subscriber(s) (${res.mode})`
                        );
                        setBroadcastForm({ subject: '', message: '' });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Broadcast Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-md-4">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Broadcast Subject (e.g. ZABS Calibration & Scale Offer) *"
                        value={broadcastForm.subject}
                        onChange={(e) =>
                          setBroadcastForm({ ...broadcastForm, subject: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-5">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Message body to send to all active subscribers *"
                        value={broadcastForm.message}
                        onChange={(e) =>
                          setBroadcastForm({ ...broadcastForm, message: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <button type="submit" className="gwe-solid-btn is-primary w-100">
                        <i className="fas fa-paper-plane me-1"></i> Send Broadcast
                      </button>
                    </div>
                  </form>
                  <form
                    className="row g-2 mb-3 p-2 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        if (newSubscriberForm.id) {
                          await apiRequest(`/marketing/subscriber/${newSubscriberForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newSubscriberForm),
                          });
                          showNotice(`Updated subscriber "${newSubscriberForm.email}"`);
                        } else {
                          await apiRequest('/marketing', {
                            method: 'POST',
                            body: JSON.stringify({ kind: 'subscriber', ...newSubscriberForm }),
                          });
                          showNotice(`Added subscriber "${newSubscriberForm.email}"`);
                        }
                        setNewSubscriberForm({
                          id: null,
                          full_name: '',
                          email: '',
                          company: '',
                          sector: 'Mining & Industrial',
                          status: 'Subscribed',
                        });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Subscriber Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-md-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Full Name *"
                        value={newSubscriberForm.full_name}
                        onChange={(e) =>
                          setNewSubscriberForm({ ...newSubscriberForm, full_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-3">
                      <input
                        type="email"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Email Address *"
                        value={newSubscriberForm.email}
                        onChange={(e) =>
                          setNewSubscriberForm({ ...newSubscriberForm, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Company"
                        value={newSubscriberForm.company}
                        onChange={(e) =>
                          setNewSubscriberForm({ ...newSubscriberForm, company: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Sector"
                        value={newSubscriberForm.sector}
                        onChange={(e) =>
                          setNewSubscriberForm({ ...newSubscriberForm, sector: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-2 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-grow-1">
                        {newSubscriberForm.id ? 'Save' : '+ Add'}
                      </button>
                      {newSubscriberForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            setNewSubscriberForm({
                              id: null,
                              full_name: '',
                              email: '',
                              company: '',
                              sector: 'Mining & Industrial',
                              status: 'Subscribed',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Subscriber</th>
                          <th>Company</th>
                          <th>Sector</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marketingData?.subscribers || []).map((s) => (
                          <tr key={s.id}>
                            <td>
                              <strong>{s.full_name}</strong>
                              <small className="d-block text-muted">{s.email}</small>
                            </td>
                            <td>{s.company}</td>
                            <td>{s.sector}</td>
                            <td>
                              <span className="gwe-status-tag is-paid">{s.status}</span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewSubscriberForm({
                                      id: s.id,
                                      full_name: s.full_name || '',
                                      email: s.email || '',
                                      company: s.company || '',
                                      sector: s.sector || '',
                                      status: s.status || 'Subscribed',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Remove subscriber "${s.email}"?`)) return;
                                    await apiRequest(`/marketing/subscriber/${s.id}`, { method: 'DELETE' });
                                    showNotice(`Removed subscriber "${s.email}"`);
                                    loadAllAdminData();
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  11E. ABANDONED CARTS RECOVERY (Dedicated Page)
                  ============================================================ */}
              {activeTab === 'abandoned-carts' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Abandoned Carts Recovery ({(marketingData?.abandoned_carts || []).length})</h5>
                      <small>Follow up with unfinished B2B checkouts via WhatsApp, SMS or email</small>
                    </div>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Items in Cart</th>
                          <th>Cart Value</th>
                          <th>Recovery Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marketingData?.abandoned_carts || []).map((a) => (
                          <tr key={a.id}>
                            <td>
                              <strong>{a.customer_name}</strong>
                              <small className="d-block text-muted">
                                {a.customer_phone} • {a.customer_email}
                              </small>
                            </td>
                            <td className="small">{a.items_summary}</td>
                            <td>
                              <strong>{formatZMW(a.cart_total_zmw)}</strong>
                            </td>
                            <td>
                              <span
                                className={`gwe-status-tag ${
                                  a.recovery_status === 'Recovered' ? 'is-paid' : 'is-pending'
                                }`}
                              >
                                {a.recovery_status}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                {a.recovery_status !== 'Recovered' && (
                                  <button
                                    type="button"
                                    className="gwe-btn-edit-pill"
                                    onClick={async () => {
                                      const next =
                                        a.recovery_status === 'Reminder Sent' ? 'Recovered' : 'Reminder Sent';
                                      await apiRequest(`/marketing/abandoned-cart/${a.id}`, {
                                        method: 'PUT',
                                        body: JSON.stringify({ recovery_status: next }),
                                      });
                                      showNotice(`Updated cart for ${a.customer_name} → ${next}`);
                                      loadAllAdminData();
                                    }}
                                  >
                                    {a.recovery_status === 'Reminder Sent' ? '✓ Mark Recovered' : 'Send Reminder'}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Remove abandoned cart for "${a.customer_name}"?`)) return;
                                    await apiRequest(`/marketing/abandoned-cart/${a.id}`, { method: 'DELETE' });
                                    showNotice(`Removed abandoned cart record`);
                                    loadAllAdminData();
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  12. STOREFRONT, REVIEWS & SEO (Section 17, 20, 21)
                  ============================================================ */}
              {/* ============================================================
                  12A. STOREFRONT HOMEPAGE LAYOUT (Dedicated)
                  ============================================================ */}
              {activeTab === 'storefront-home' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Storefront Homepage Section Order &amp; Live Preview</h5>
                      <small>Control the public eCommerce storefront layout and launch the live Banner Studio</small>
                    </div>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="gwe-solid-btn is-dark"
                        onClick={() => selectTab('banners')}
                      >
                        Open Banner Studio
                      </button>
                      <a
                        href={PUBLIC_STOREFRONT_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="gwe-solid-btn is-primary"
                      >
                        <i className="fas fa-external-link-alt"></i> Preview Live Storefront
                      </a>
                    </div>
                  </div>
                  <div className="gwe-flat-box">
                    <h6>Active Public Homepage Sections</h6>
                    <ol className="small mb-0 ps-3">
                      <li>Promotional Strip Banner (Dynamic from Banner Studio)</li>
                      <li>Homepage Hero Banner (Dynamic Responsive Desktop/Tablet/Mobile)</li>
                      <li>ZABS Certification &amp; Lipila Mobile Money Trust Bar</li>
                      <li>Live Order &amp; Calibration Dispatch Tracker</li>
                      <li>Filterable Equipment Catalogue &amp; Shopping Cart</li>
                      <li>Secondary Calibration &amp; Weighbridge Category Banner</li>
                    </ol>
                  </div>
                </div>
              )}

              {/* ============================================================
                  12B. STOREFRONT CONTENT & TRUST BAR COPY (Dedicated)
                  ============================================================ */}
              {activeTab === 'storefront-content' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Storefront Content &amp; Trust Bar Messaging</h5>
                      <small>Edit homepage announcement text and trust bar copy saved to the database</small>
                    </div>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest('/settings', {
                        method: 'POST',
                        body: JSON.stringify({
                          setting_key: 'storefront_content',
                          setting_value: {
                            hero_announcement: storefrontConfigForm.hero_announcement,
                            trust_bar_text: storefrontConfigForm.trust_bar_text,
                          },
                        }),
                      });
                      showNotice('Saved storefront content settings');
                      loadAllAdminData();
                    }}
                  >
                    <div className="mb-3">
                      <label className="small fw-bold d-block mb-1">Hero Announcement Line</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        value={storefrontConfigForm.hero_announcement}
                        onChange={(e) =>
                          setStorefrontConfigForm({
                            ...storefrontConfigForm,
                            hero_announcement: e.target.value,
                          })
                        }
                      />
                    </div>
                    <div className="mb-3">
                      <label className="small fw-bold d-block mb-1">Trust Bar Copy</label>
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        value={storefrontConfigForm.trust_bar_text}
                        onChange={(e) =>
                          setStorefrontConfigForm({
                            ...storefrontConfigForm,
                            trust_bar_text: e.target.value,
                          })
                        }
                      />
                    </div>
                    <button type="submit" className="gwe-solid-btn is-primary">
                      <i className="fas fa-save"></i> Save Storefront Content
                    </button>
                  </form>
                </div>
              )}

              {/* ============================================================
                  12C. STOREFRONT NAVIGATION MENUS (Dedicated)
                  ============================================================ */}
              {activeTab === 'storefront-nav' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Public Storefront Navigation Menus</h5>
                      <small>Active routes published on the public storefront (zero admin links exposed)</small>
                    </div>
                    <a
                      href={PUBLIC_STOREFRONT_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="gwe-solid-btn is-primary"
                    >
                      <i className="fas fa-external-link-alt"></i> Open Public Site
                    </a>
                  </div>
                  <table className="gwe-table">
                    <thead>
                      <tr>
                        <th>Menu Label</th>
                        <th>Route Path</th>
                        <th>Visibility</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: 'Home', path: '/', scope: 'Header & Footer (Public)' },
                        { label: 'About Us', path: '/about-us', scope: 'Header & Footer (Public)' },
                        { label: 'Services & ZABS Calibration', path: '/services', scope: 'Header & Footer (Public)' },
                        { label: 'Equipment Catalogue', path: '/products', scope: 'Header & Footer (Public)' },
                        { label: 'Online Shop & Checkout', path: '/shop', scope: 'Header CTA & Footer (Public)' },
                        { label: 'Contact Us', path: '/contact-us', scope: 'Header & Footer (Public)' },
                      ].map((item) => (
                        <tr key={item.path}>
                          <td>
                            <strong>{item.label}</strong>
                          </td>
                          <td>
                            <code>{item.path}</code>
                          </td>
                          <td>
                            <span className="gwe-status-tag is-paid">{item.scope}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ============================================================
                  12D. CUSTOMER REVIEWS & RATINGS MODERATION (Dedicated)
                  ============================================================ */}
              {activeTab === 'reviews' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Customer Reviews &amp; Ratings Moderation ({reviews.length})</h5>
                      <small>Approve, reply inline, or delete verified buyer reviews displayed on public product pages</small>
                    </div>
                    <select
                      className="gwe-flat-select"
                      value={reviewStatusFilter}
                      onChange={(e) => setReviewStatusFilter(e.target.value)}
                    >
                      <option value="all">All Statuses ({reviews.length})</option>
                      <option value="Pending">Pending</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                    </select>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Customer &amp; Company</th>
                          <th>Rating</th>
                          <th>Review &amp; Admin Reply</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reviews
                          .filter((r) => reviewStatusFilter === 'all' || r.status === reviewStatusFilter)
                          .map((r) => (
                          <tr key={r.id}>
                            <td>
                              <strong>{r.product_name}</strong>
                            </td>
                            <td>
                              <strong>{r.customer_name}</strong>
                              <small className="d-block text-muted">{r.customer_company}</small>
                            </td>
                            <td className="text-warning fw-bold">{'★'.repeat(r.rating)}</td>
                            <td className="small">
                              <strong>{r.title}</strong>
                              <div>{r.comment}</div>
                              {r.admin_reply && replyingReviewId !== r.id && (
                                <div className="text-danger mt-1">
                                  <strong>Admin Reply:</strong> {r.admin_reply}
                                </div>
                              )}
                              {replyingReviewId === r.id && (
                                <div className="mt-2 p-2 gwe-flat-box">
                                  <textarea
                                    rows={2}
                                    className="gwe-flat-input w-100 mb-2"
                                    placeholder="Write your public reply to this customer..."
                                    value={replyDraft}
                                    onChange={(e) => setReplyDraft(e.target.value)}
                                  />
                                  <div className="d-flex gap-1">
                                    <button
                                      type="button"
                                      className="gwe-solid-btn is-primary"
                                      onClick={async () => {
                                        if (!replyDraft.trim()) {
                                          showNotice('Please enter a reply message');
                                          return;
                                        }
                                        try {
                                          await apiRequest('/reviews', {
                                            method: 'POST',
                                            body: JSON.stringify({
                                              review_id: r.id,
                                              admin_reply: replyDraft.trim(),
                                            }),
                                          });
                                          setReplyingReviewId(null);
                                          setReplyDraft('');
                                          showNotice(`Saved public reply to ${r.customer_name}`);
                                          loadAllAdminData();
                                        } catch (err) {
                                          showNotice(`Reply Error: ${err.message}`);
                                        }
                                      }}
                                    >
                                      Save Reply
                                    </button>
                                    <button
                                      type="button"
                                      className="gwe-solid-btn"
                                      onClick={() => {
                                        setReplyingReviewId(null);
                                        setReplyDraft('');
                                      }}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>
                            <td>
                              <span
                                className={`gwe-status-tag ${
                                  r.status === 'Approved'
                                    ? 'is-paid'
                                    : r.status === 'Pending'
                                    ? 'is-pending'
                                    : 'is-danger'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() => {
                                    setReplyingReviewId(r.id);
                                    setReplyDraft(
                                      r.admin_reply || 'Thank you for trusting Global Weighing Equipments Ltd!'
                                    );
                                  }}
                                >
                                  <i className="fas fa-reply"></i> Reply
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn"
                                  onClick={async () => {
                                    try {
                                      const nextStatus =
                                        r.status === 'Approved' ? 'Rejected' : 'Approved';
                                      await apiRequest('/reviews', {
                                        method: 'POST',
                                        body: JSON.stringify({
                                          review_id: r.id,
                                          status: nextStatus,
                                        }),
                                      });
                                      showNotice(`Review ${nextStatus}`);
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Review Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  {r.status === 'Approved' ? 'Reject' : 'Approve'}
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn text-danger"
                                  onClick={async () => {
                                    if (!await confirmAction(`Delete review by ${r.customer_name}?`)) return;
                                    try {
                                      await apiRequest(`/reviews/${r.id}`, { method: 'DELETE' });
                                      showNotice('Deleted customer review');
                                      loadAllAdminData();
                                    } catch (err) {
                                      showNotice(`Delete Error: ${err.message}`);
                                    }
                                  }}
                                >
                                  <i className="fas fa-trash"></i>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  12E. SEO METADATA, CANONICAL & ROBOTS CONTROL (Dedicated)
                  ============================================================ */}
              {activeTab === 'seo' && (
                <AdminSeoWorkspace
                  apiRequest={apiRequest}
                  showNotice={showNotice}
                  PUBLIC_STOREFRONT_URL={PUBLIC_STOREFRONT_URL}
                  confirmAction={confirmAction}
                />
              )}

              {/* ============================================================
                  13. REPORTS & ANALYTICS (Section 18)
                  ============================================================ */}
              {/* ============================================================
                  13A. SALES ANALYTICS (Dedicated)
                  ============================================================ */}
              {activeTab === 'sales-analytics' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Sales Performance by Payment Gateway &amp; Zambian Hub ({dateRangeFilter})</h5>
                      <small>Channel revenue breakdown across Lipila Mobile Money, Cards, RTGS &amp; regional hubs</small>
                    </div>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="gwe-solid-btn"
                        onClick={() =>
                          handleExportCSV('GWE-Sales-Analytics.csv', overview?.charts?.revenue_over_time || [])
                        }
                      >
                        Export CSV
                      </button>
                      <button type="button" className="gwe-solid-btn is-primary" onClick={() => window.print()}>
                        Print Report
                      </button>
                    </div>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <h6>Revenue by Payment Gateway</h6>
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>Payment Method</th>
                            <th className="text-end">Total Processed (ZMW)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(overview?.charts?.sales_by_payment || []).map((p) => (
                            <tr key={p.name}>
                              <td>{p.name}</td>
                              <td className="text-end">
                                <strong>{formatZMW(p.value)}</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="col-md-6">
                      <h6>Revenue by Zambian Delivery Hub</h6>
                      <table className="gwe-table">
                        <thead>
                          <tr>
                            <th>City / Hub</th>
                            <th className="text-end">Total Revenue (ZMW)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(overview?.charts?.sales_by_location || []).map((l) => (
                            <tr key={l.city}>
                              <td>{l.city}</td>
                              <td className="text-end">
                                <strong>{formatZMW(l.revenue)}</strong>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  13B. PRODUCT PERFORMANCE & MARGIN ANALYTICS (Dedicated)
                  ============================================================ */}
              {activeTab === 'product-analytics' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Product Performance &amp; Gross Margin Analytics ({products.length} Models)</h5>
                      <small>Unit price, landed cost, profit margin %, and stock valuation per equipment model</small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn is-primary"
                      onClick={() =>
                        handleExportCSV(
                          'GWE-Product-Margin-Analytics.csv',
                          products.map((p) => ({
                            sku: p.sku,
                            name: p.name,
                            category: p.category_name,
                            price_zmw: p.effective_price ?? p.regular_price ?? 0,
                            cost_price_zmw: p.cost_price,
                            margin_percent: p.profit_margin_percent,
                            stock_quantity: p.stock_quantity,
                          }))
                        )
                      }
                    >
                      Export Product Margin CSV
                    </button>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Equipment &amp; SKU</th>
                          <th>Category</th>
                          <th className="text-end">Selling Price</th>
                          <th className="text-end">Landed Cost</th>
                          <th className="text-end">Profit Margin</th>
                          <th className="text-end">In Stock</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <strong>{p.name}</strong>
                              <small className="d-block text-muted"><code>{p.sku}</code></small>
                            </td>
                            <td>{p.category_name}</td>
                            <td className="text-end">{formatZMW(p.effective_price ?? p.regular_price ?? 0)}</td>
                            <td className="text-end">{formatZMW(p.cost_price)}</td>
                            <td className="text-end">
                              <strong className="text-success">{p.profit_margin_percent}%</strong>
                            </td>
                            <td className="text-end">{p.stock_quantity}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  13C. CUSTOMER LIFETIME VALUE ANALYTICS (Dedicated)
                  ============================================================ */}
              {activeTab === 'customer-analytics' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Customer Lifetime Value &amp; Corporate B2B Analytics ({customers.length} Accounts)</h5>
                      <small>Ranked by total ZMW spend, order frequency, and average order value</small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn is-primary"
                      onClick={() => handleExportCSV('GWE-Customer-LTV-Analytics.csv', customers)}
                    >
                      Export Customer LTV CSV
                    </button>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Company / Account</th>
                          <th>City</th>
                          <th>Segment</th>
                          <th className="text-end">Orders</th>
                          <th className="text-end">Avg Order Value</th>
                          <th className="text-end">Lifetime Value (ZMW)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[...customers]
                          .sort((a, b) => (b.total_spent || 0) - (a.total_spent || 0))
                          .map((c) => (
                            <tr key={c.id}>
                              <td>
                                <strong>{c.company_name || c.full_name}</strong>
                                <small className="d-block text-muted">{c.email}</small>
                              </td>
                              <td>{c.city}</td>
                              <td><span className="gwe-status-tag is-info">{c.segment}</span></td>
                              <td className="text-end">{c.orders_count}</td>
                              <td className="text-end">{formatZMW(c.average_order_value)}</td>
                              <td className="text-end"><strong>{formatZMW(c.total_spent)}</strong></td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  13D. MARKETING ROI & ATTRIBUTION REPORTS (Dedicated)
                  ============================================================ */}
              {activeTab === 'marketing-reports' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Marketing ROI, Campaign &amp; Coupon Attribution Report</h5>
                      <small>Impressions, clicks, conversions, and ZMW revenue attributed per campaign</small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn is-primary"
                      onClick={() =>
                        handleExportCSV('GWE-Marketing-ROI-Report.csv', marketingData?.campaigns || [])
                      }
                    >
                      Export Marketing ROI CSV
                    </button>
                  </div>
                  <div className="row g-2 mb-3">
                    <div className="col-md-3">
                      <div className="gwe-flat-box p-2">
                        <small className="text-muted d-block">Total Impressions</small>
                        <strong className="fs-5">
                          {(marketingData?.campaigns || []).reduce((acc, c) => acc + (c.impressions || 0), 0).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                    <div className="col-md-3">
                      <div className="gwe-flat-box p-2">
                        <small className="text-muted d-block">Total Clicks</small>
                        <strong className="fs-5">
                          {(marketingData?.campaigns || []).reduce((acc, c) => acc + (c.clicks || 0), 0).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                    <div className="col-md-3">
                      <div className="gwe-flat-box p-2">
                        <small className="text-muted d-block">Paid Conversions</small>
                        <strong className="fs-5">
                          {(marketingData?.campaigns || []).reduce((acc, c) => acc + (c.conversions || 0), 0).toLocaleString()}
                        </strong>
                      </div>
                    </div>
                    <div className="col-md-3">
                      <div className="gwe-flat-box p-2">
                        <small className="text-muted d-block">Attributed Revenue</small>
                        <strong className="fs-5 text-success">
                          {formatZMW(
                            (marketingData?.campaigns || []).reduce((acc, c) => acc + Number(c.revenue_zmw || 0), 0)
                          )}
                        </strong>
                      </div>
                    </div>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Campaign</th>
                          <th className="text-end">Budget (ZMW)</th>
                          <th className="text-end">Impressions</th>
                          <th className="text-end">Clicks</th>
                          <th className="text-end">CTR</th>
                          <th className="text-end">Conversions</th>
                          <th className="text-end">Attributed Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(marketingData?.campaigns || []).map((c) => {
                          const impr = c.impressions || 0;
                          const clicks = c.clicks || 0;
                          const ctr = impr > 0 ? ((clicks / impr) * 100).toFixed(1) : '0.0';
                          return (
                            <tr key={c.id}>
                              <td>
                                <strong>{c.name}</strong>
                                <small className="d-block text-muted">
                                  {c.target_categories || 'All Categories'} • {c.start_date || '—'} → {c.end_date || '—'}
                                </small>
                              </td>
                              <td className="text-end">{formatZMW(c.budget_zmw)}</td>
                              <td className="text-end">{impr.toLocaleString()}</td>
                              <td className="text-end">{clicks.toLocaleString()}</td>
                              <td className="text-end">{ctr}%</td>
                              <td className="text-end">{c.conversions || 0}</td>
                              <td className="text-end"><strong>{formatZMW(c.revenue_zmw)}</strong></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  13E. FINANCIAL & ZRA VAT STATEMENT (Dedicated)
                  ============================================================ */}
              {activeTab === 'financial-reports' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Enterprise Financial &amp; 16% ZRA VAT Statement ({dateRangeFilter})</h5>
                      <small>Gross Sales, 16% ZRA VAT Collected, Refunds Deducted &amp; Net Realized Revenue</small>
                    </div>
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="gwe-solid-btn"
                        onClick={() =>
                          handleExportCSV('GWE-Financial-Statement.csv', overview?.charts?.revenue_over_time || [])
                        }
                      >
                        Export CSV / Excel
                      </button>
                      <button type="button" className="gwe-solid-btn is-primary" onClick={() => window.print()}>
                        Print / Save PDF
                      </button>
                    </div>
                  </div>
                  <div className="gwe-kpi-grid">
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Gross Sales Revenue</span>
                      <strong className="gwe-kpi-value">{formatZMW(kpis.total_revenue_zmw)}</strong>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">ZRA VAT Collected (16%)</span>
                      <strong className="gwe-kpi-value">{formatZMW(kpis.total_tax_zmw)}</strong>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Total Refunds Deducted</span>
                      <strong className="gwe-kpi-value">{formatZMW(kpis.refunds_zmw)}</strong>
                    </div>
                    <div className="gwe-kpi-tile">
                      <span className="gwe-kpi-label">Net Realized Revenue</span>
                      <strong className="gwe-kpi-value text-success">{formatZMW(kpis.net_revenue_zmw)}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================
                  14. STAFF, ROLES & PERMISSIONS, NOTIFICATIONS, AUDIT LOGS, SETTINGS
                  ============================================================ */}
              {/* ============================================================
                  14A. NOTIFICATIONS CENTRE (Dedicated)
                  ============================================================ */}
              {activeTab === 'notifications' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <h5>Centralized Notification Centre ({notifications.length})</h5>
                    <button
                      type="button"
                      className="gwe-solid-btn"
                      onClick={async () => {
                        await apiRequest('/notifications', {
                          method: 'POST',
                          body: JSON.stringify({ mark_all_read: true }),
                        });
                        showNotice('Marked all notifications as read');
                        loadAllAdminData();
                      }}
                    >
                      Mark All as Read
                    </button>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Category</th>
                          <th>Notification</th>
                          <th>Timestamp</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {notifications.map((n) => (
                          <tr key={n.id}>
                            <td>
                              <span
                                className={`gwe-status-tag ${
                                  n.severity === 'critical'
                                    ? 'is-danger'
                                    : n.severity === 'success'
                                    ? 'is-paid'
                                    : 'is-info'
                                }`}
                              >
                                {n.category}
                              </span>
                            </td>
                            <td>
                              <strong>{n.title}</strong>
                              <small className="d-block text-muted">{n.message}</small>
                            </td>
                            <td className="small">{n.created_at.slice(0, 16).replace('T', ' ')}</td>
                            <td>
                              <div className="d-inline-flex align-items-center gap-1">
                                {n.is_read ? (
                                  <span className="text-muted small">Read</span>
                                ) : (
                                  <button
                                    type="button"
                                    className="gwe-action-btn"
                                    onClick={async () => {
                                      await apiRequest('/notifications', {
                                        method: 'POST',
                                        body: JSON.stringify({ id: n.id }),
                                      });
                                      loadAllAdminData();
                                    }}
                                  >
                                    Mark Read
                                  </button>
                                )}
                                {n.link && n.link.includes('tab=') && (
                                  <button
                                    type="button"
                                    className="gwe-btn-edit-pill"
                                    onClick={() => {
                                      const match = n.link.match(/tab=([a-z0-9-]+)/i);
                                      if (match) selectTab(match[1]);
                                    }}
                                  >
                                    Open ↗
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  14B. STAFF ACCOUNTS (Dedicated Full-Width CRUD)
                  ============================================================ */}
              {activeTab === 'staff' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Authorized Staff Accounts ({(staffData?.staff || []).length})</h5>
                      <small>Invite workers by email with scoped roles, or edit/deactivate existing accounts</small>
                    </div>
                  </div>
                  <AdminStaffInvitePanel
                    roles={staffData?.roles || []}
                    apiRequest={apiRequest}
                    showNotice={showNotice}
                    confirmAction={confirmAction}
                  />
                  <form
                    className="row g-2 mb-3 p-2 gwe-flat-box"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        if (newStaffForm.id) {
                          await apiRequest(`/staff/${newStaffForm.id}`, {
                            method: 'PUT',
                            body: JSON.stringify(newStaffForm),
                          });
                          showNotice(`Updated staff account "${newStaffForm.full_name}"`);
                        } else {
                          await apiRequest('/staff', {
                            method: 'POST',
                            body: JSON.stringify(newStaffForm),
                          });
                          showNotice('Created new staff account');
                        }
                        setNewStaffForm({
                          id: null,
                          full_name: '',
                          email: '',
                          phone: '+260 97',
                          password: 'Staff@2026',
                          role_id: 3,
                          branch: 'Lusaka HQ',
                        });
                        loadAllAdminData();
                      } catch (err) {
                        showNotice(`Staff Error: ${err.message}`);
                      }
                    }}
                  >
                    <div className="col-sm-3">
                      <input
                        type="text"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Staff Full Name *"
                        value={newStaffForm.full_name}
                        onChange={(e) =>
                          setNewStaffForm({ ...newStaffForm, full_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-sm-3">
                      <input
                        type="email"
                        required
                        className="gwe-flat-input w-100"
                        placeholder="Staff Email *"
                        value={newStaffForm.email}
                        onChange={(e) =>
                          setNewStaffForm({ ...newStaffForm, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-sm-2">
                      <select
                        className="gwe-flat-select w-100"
                        value={newStaffForm.role_id}
                        onChange={(e) =>
                          setNewStaffForm({
                            ...newStaffForm,
                            role_id: Number(e.target.value),
                          })
                        }
                      >
                        {(staffData?.roles || []).map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-sm-2">
                      <input
                        type="text"
                        className="gwe-flat-input w-100"
                        placeholder="Branch"
                        value={newStaffForm.branch}
                        onChange={(e) =>
                          setNewStaffForm({ ...newStaffForm, branch: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-sm-2 d-flex gap-1">
                      <button type="submit" className="gwe-solid-btn is-primary flex-grow-1">
                        {newStaffForm.id ? 'Save' : '+ Add Staff'}
                      </button>
                      {newStaffForm.id && (
                        <button
                          type="button"
                          className="gwe-solid-btn"
                          onClick={() =>
                            setNewStaffForm({
                              id: null,
                              full_name: '',
                              email: '',
                              phone: '+260 97',
                              password: 'Staff@2026',
                              role_id: 3,
                              branch: 'Lusaka HQ',
                            })
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Name &amp; Email</th>
                          <th>Assigned Role</th>
                          <th>Branch</th>
                          <th>Status</th>
                          <th className="text-end">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(staffData?.staff || []).map((u) => (
                          <tr key={u.id}>
                            <td>
                              <strong>{u.full_name}</strong>
                              <small className="d-block text-muted">{u.email}</small>
                            </td>
                            <td>
                              <strong>{u.role_name}</strong>
                            </td>
                            <td>{u.branch}</td>
                            <td>
                              <span
                                className={`gwe-status-tag ${
                                  u.is_active ? 'is-paid' : 'is-danger'
                                }`}
                              >
                                {u.is_active ? 'Active' : 'Deactivated'}
                              </span>
                            </td>
                            <td className="text-end">
                              <div className="d-inline-flex gap-1">
                                <button
                                  type="button"
                                  className="gwe-btn-edit-pill"
                                  onClick={() =>
                                    setNewStaffForm({
                                      id: u.id,
                                      full_name: u.full_name || '',
                                      email: u.email || '',
                                      phone: u.phone || '+260 97',
                                      password: '',
                                      role_id: u.role_id || 3,
                                      branch: u.branch || 'Lusaka HQ',
                                    })
                                  }
                                >
                                  <i className="fas fa-pen"></i> Edit
                                </button>
                                <button
                                  type="button"
                                  className="gwe-action-btn"
                                  onClick={() => setResetPwStaffUser(u)}
                                >
                                  <i className="fas fa-key"></i> Reset PW
                                </button>
                                {u.id !== currentUser?.id ? (
                                  <>
                                    <button
                                      type="button"
                                      className="gwe-action-btn"
                                      onClick={async () => {
                                        try {
                                          await apiRequest('/staff', {
                                            method: 'POST',
                                            body: JSON.stringify({ toggle_user_id: u.id }),
                                          });
                                          showNotice(`Toggled status for ${u.full_name}`);
                                          loadAllAdminData();
                                        } catch (err) {
                                          showNotice(`Staff Error: ${err.message}`);
                                        }
                                      }}
                                    >
                                      {u.is_active ? 'Deactivate' : 'Activate'}
                                    </button>
                                    <button
                                      type="button"
                                      className="gwe-action-btn text-danger"
                                      onClick={async () => {
                                        if (!await confirmAction(`Delete staff account "${u.full_name}"?`)) return;
                                        try {
                                          await apiRequest(`/staff/${u.id}`, { method: 'DELETE' });
                                          showNotice(`Deleted staff account "${u.full_name}"`);
                                          loadAllAdminData();
                                        } catch (err) {
                                          showNotice(`Delete Error: ${err.message}`);
                                        }
                                      }}
                                    >
                                      <i className="fas fa-trash"></i>
                                    </button>
                                  </>
                                ) : (
                                  <span className="small text-muted px-2">Current Session</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  14C. ENTERPRISE RBAC ROLES & PERMISSIONS (Dedicated)
                  ============================================================ */}
              {activeTab === 'roles' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Enterprise RBAC Roles &amp; Permissions Matrix ({(staffData?.roles || []).length} Roles)</h5>
                      <small>Strict server-side role permissions enforced across all /api/v1/* endpoints</small>
                    </div>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Role Title</th>
                          <th>Slug</th>
                          <th>Access Scope</th>
                          <th>Permissions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(staffData?.roles || []).map((r) => (
                          <tr key={r.id}>
                            <td>
                              <strong>{r.name}</strong>
                            </td>
                            <td><code>{r.slug}</code></td>
                            <td className="small">{r.description}</td>
                            <td className="small">
                              {(r.permissions || []).map((perm) => (
                                <span key={perm} className="gwe-status-tag is-info me-1 mb-1">
                                  {perm}
                                </span>
                              ))}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================
                  14D. SYSTEM SETTINGS & ZRA TAX CONFIGURATION (Dedicated)
                  ============================================================ */}
              {activeTab === 'settings' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <h5>System Settings, ZMW Currency, Lipila Gateway &amp; ZRA VAT</h5>
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await apiRequest('/settings', {
                        method: 'POST',
                        body: JSON.stringify({
                          setting_key: 'general',
                          setting_value: {
                            store_name: settingsForm.store_name,
                            store_address: settingsForm.store_address,
                            zra_tpin: settingsForm.zra_tpin,
                            logo_url: settingsForm.logo_url || '',
                          },
                        }),
                      });
                      await apiRequest('/settings', {
                        method: 'POST',
                        body: JSON.stringify({
                          tax_rate_percent: Number(settingsForm.vat_rate_percent),
                          tax_regime: settingsForm.tax_regime || 'VAT',
                          tax_pricing_mode: settingsForm.tax_pricing_mode || 'exclusive',
                        }),
                      });
                      showNotice('Saved store settings and Zambian tax configuration');
                      loadAllAdminData();
                    }}
                  >
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="gwe-flat-box h-100">
                          <h6>General Store Configuration</h6>
                          <div className="mb-2">
                            <label className="small fw-bold d-block mb-1">Store Name</label>
                            <input
                              type="text"
                              className="gwe-flat-input w-100"
                              value={settingsForm.store_name}
                              onChange={(e) =>
                                setSettingsForm({ ...settingsForm, store_name: e.target.value })
                              }
                            />
                          </div>
                          <div className="mb-2">
                            <label className="small fw-bold d-block mb-1">Headquarters Address</label>
                            <input
                              type="text"
                              className="gwe-flat-input w-100"
                              value={settingsForm.store_address}
                              onChange={(e) =>
                                setSettingsForm({
                                  ...settingsForm,
                                  store_address: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="row g-2">
                            <div className="col-6">
                              <label className="small fw-bold d-block mb-1">ZRA Corporate TPIN</label>
                              <input
                                type="text"
                                className="gwe-flat-input w-100"
                                value={settingsForm.zra_tpin}
                                onChange={(e) =>
                                  setSettingsForm({ ...settingsForm, zra_tpin: e.target.value })
                                }
                              />
                            </div>
                            <div className="col-12 mt-2">
                              <MinioImageUploader
                                label="Store / Report Logo (Used on Branded PDF & Print Reports)"
                                value={settingsForm.logo_url || ''}
                                entityType="store_logo"
                                compact
                                onChange={(url) =>
                                  setSettingsForm({ ...settingsForm, logo_url: url })
                                }
                              />
                            </div>
                            <div className="col-6">
                              <label className="small fw-bold d-block mb-1">Zambian Tax Regime</label>
                              <select
                                className="gwe-flat-select w-100"
                                value={settingsForm.tax_regime || 'VAT'}
                                onChange={(e) => {
                                  const nextRegime = e.target.value;
                                  setSettingsForm({
                                    ...settingsForm,
                                    tax_regime: nextRegime,
                                    vat_rate_percent:
                                      nextRegime === 'TOT'
                                        ? 5
                                        : nextRegime === 'None'
                                          ? 0
                                          : settingsForm.vat_rate_percent || 16,
                                  });
                                }}
                              >
                                <option value="VAT">VAT (Value Added Tax)</option>
                                <option value="TOT">TOT (Turnover Tax — 5% Monthly Gross)</option>
                                <option value="None">None / Tax Exempt (0%)</option>
                              </select>
                            </div>
                            <div className="col-6">
                              <label className="small fw-bold d-block mb-1">
                                {settingsForm.tax_regime === 'TOT' ? 'TOT Rate (%)' : 'Default Tax / VAT (%)'}
                              </label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                className="gwe-flat-input w-100"
                                value={settingsForm.vat_rate_percent}
                                onChange={(e) =>
                                  setSettingsForm({
                                    ...settingsForm,
                                    vat_rate_percent: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="col-12 mt-2">
                              <label className="small fw-bold d-block mb-1">Checkout Pricing Mode</label>
                              <select
                                className="gwe-flat-select w-100"
                                value={settingsForm.tax_pricing_mode || 'exclusive'}
                                onChange={(e) =>
                                  setSettingsForm({
                                    ...settingsForm,
                                    tax_pricing_mode: e.target.value,
                                  })
                                }
                              >
                                <option value="exclusive">Tax Exclusive (Add VAT at checkout if rate &gt; 0%)</option>
                                <option value="inclusive">Tax Inclusive (Product prices already include tax — do not add extra)</option>
                              </select>
                              <small className="text-muted d-block mt-1">
                                {settingsForm.tax_regime === 'TOT'
                                  ? 'Turnover Tax (TOT) is calculated internally on gross monthly sales and is NOT added to customer checkout.'
                                  : Number(settingsForm.vat_rate_percent) === 0 || settingsForm.tax_regime === 'None'
                                    ? 'Tax is 0% — customers will see ZMW 0.00 tax at checkout.'
                                    : settingsForm.tax_pricing_mode === 'inclusive'
                                      ? 'Tax Inclusive — no extra tax is added on top of product prices at checkout.'
                                      : `VAT (${settingsForm.vat_rate_percent}%) will be added on top of taxable subtotal at checkout.`}
                              </small>
                            </div>
                          </div>
                          <button type="submit" className="gwe-solid-btn is-primary mt-3">
                            <i className="fas fa-save"></i> Save Store &amp; VAT Settings
                          </button>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="gwe-flat-box h-100">
                          <h6>Active Zambian Payment Gateways (Lipila)</h6>
                          <p className="small mb-2">
                            <strong>Lipila Environment:</strong>{' '}
                            <code>{lipilaConfig?.base_url || 'https://api.lipila.dev'}</code>
                          </p>
                          <p className="small mb-2">
                            <strong>Lipila Channels:</strong> MTN Money, Airtel Money, Zamtel Kwacha, Visa / Mastercard / Amex
                          </p>
                          <p className="small mb-2">
                            <strong>USSD Till Fallback:</strong>{' '}
                            <code>{lipilaConfig?.ussd_template || '*488*488019*AMOUNT#'}</code>
                          </p>
                          <p className="small mb-3">
                            <strong>Corporate Bank RTGS:</strong>{' '}
                            {settingsData?.settings?.payments?.bank_details}
                          </p>
                          <button
                            type="button"
                            className="gwe-solid-btn is-dark"
                            onClick={() => selectTab('payments')}
                          >
                            <i className="fas fa-key"></i> Configure Lipila API Keys &amp; Webhooks
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                  <AdminSmtpSettingsPanel
                    apiRequest={apiRequest}
                    showNotice={showNotice}
                    settingsData={settingsData}
                    loadAllAdminData={loadAllAdminData}
                  />
                </div>
              )}

              {/* ============================================================
                  14E. AUDITABLE SYSTEM ACTIVITY LOGS (Dedicated)
                  ============================================================ */}
              {activeTab === 'activity-logs' && (
                <div className="gwe-panel">
                  <div className="gwe-panel-header">
                    <div>
                      <h5>Immutable Staff Activity &amp; Security Audit Log ({(staffData?.audit_logs || []).length})</h5>
                      <small>Tamper-evident record of every administrative action across the platform</small>
                    </div>
                    <button
                      type="button"
                      className="gwe-solid-btn"
                      onClick={() => handleExportCSV('GWE-Audit-Logs.csv', staffData?.audit_logs || [])}
                    >
                      Export Audit Log CSV
                    </button>
                  </div>
                  <div className="table-responsive">
                    <table className="gwe-table">
                      <thead>
                        <tr>
                          <th>Timestamp</th>
                          <th>Staff Member</th>
                          <th>Role</th>
                          <th>Module</th>
                          <th>Action</th>
                          <th>Record</th>
                          <th>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(staffData?.audit_logs || []).map((log) => (
                          <tr key={log.id}>
                            <td className="small">
                              {log.created_at.slice(0, 19).replace('T', ' ')}
                            </td>
                            <td>
                              <strong>{log.user_name}</strong>
                            </td>
                            <td className="small">{log.user_role}</td>
                            <td>{log.module}</td>
                            <td>
                              <strong>{log.action}</strong>
                            </td>
                            <td>
                              <code>{log.record_id}</code>
                            </td>
                            <td className="small">{log.details}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* ====================================================================
          MODAL 1: ADVANCED PROMOTIONAL BANNER EDITOR & LIVE DEVICE PREVIEW
          ==================================================================== */}
      {bannerModalOpen && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBannerModalOpen(false);
          }}
        >
          <div className="gwe-admin-modal-wide">
            <div className="gwe-panel-header mb-3">
              <div>
                <h4>
                  {bannerForm.id
                    ? `Edit Promotional Banner #${bannerForm.id}`
                    : 'Create New Promotional Banner'}
                </h4>
                <small>
                  Configure desktop/tablet/mobile images, focal point, overlay contrast, schedule &amp; live preview
                </small>
              </div>
              <button
                type="button"
                className="gwe-action-btn"
                onClick={() => setBannerModalOpen(false)}
              >
                <IconClose size={18} />
              </button>
            </div>

            {/* LIVE MULTI-DEVICE BANNER PREVIEW (Desktop / Tablet / Mobile) */}
            <div className="gwe-banner-preview-box mb-4">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                <strong className="small text-uppercase">
                  Live Storefront Preview ({bannerForm.placement})
                </strong>
                <div className="gwe-bildit-device-switcher">
                  {[
                    { id: 'desktop', icon: 'fas fa-desktop', label: 'Desktop' },
                    { id: 'tablet', icon: 'fas fa-tablet-alt', label: 'Tablet' },
                    { id: 'mobile', icon: 'fas fa-mobile-alt', label: 'Mobile' },
                  ].map((dev) => (
                    <button
                      key={dev.id}
                      type="button"
                      className={`gwe-bildit-device-btn ${
                        bannerPreviewDevice === dev.id ? 'is-active' : ''
                      }`}
                      onClick={() => setBannerPreviewDevice(dev.id)}
                    >
                      <i className={dev.icon}></i>
                      <span>{dev.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="gwe-banner-preview-frame"
                style={{
                  maxWidth:
                    bannerPreviewDevice === 'mobile'
                      ? '380px'
                      : bannerPreviewDevice === 'tablet'
                      ? '740px'
                      : '100%',
                  height: bannerPreviewDevice === 'mobile' ? '260px' : '240px',
                  backgroundImage: `url(${
                    bannerPreviewDevice === 'mobile'
                      ? bannerForm.mobile_image || bannerForm.desktop_image
                      : bannerPreviewDevice === 'tablet'
                      ? bannerForm.tablet_image || bannerForm.desktop_image
                      : bannerForm.desktop_image
                  })`,
                  backgroundPosition: bannerForm.focal_point || 'center center',
                  backgroundSize: 'cover',
                  textAlign: bannerForm.text_alignment || 'left',
                }}
              >
                <div
                  className="gwe-banner-preview-overlay"
                  style={{
                    backgroundColor: bannerForm.overlay_color || '#0B0E14',
                    opacity: bannerForm.overlay_opacity ?? 0.72,
                  }}
                ></div>
                <div className="gwe-banner-preview-content">
                  <span className="gw-store-campaign-tag">{bannerForm.campaign_name}</span>
                  <h3 style={{ color: bannerForm.text_color || '#FFFFFF' }}>
                    {bannerForm.headline || 'Banner Headline'}
                  </h3>
                  <p style={{ color: bannerForm.text_color || '#FFFFFF' }}>
                    {bannerForm.subtitle}
                  </p>
                  <span
                    className="d-inline-block px-3 py-2 fw-bold text-uppercase small"
                    style={{
                      backgroundColor: bannerForm.cta_bg_color || '#F30F0F',
                      color: bannerForm.cta_text_color || '#FFFFFF',
                    }}
                  >
                    {bannerForm.cta_text || 'Shop Now'} →
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSaveBanner}>
              <div className="row g-3">
                <div className="col-12">
                  <div className="gwe-form-section-title">1. Placement, Content &amp; Call-to-Action</div>
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Internal Banner Name *</label>
                  <input
                    type="text"
                    required
                    className="gwe-flat-input w-100"
                    value={bannerForm.internal_name}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, internal_name: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Banner Placement *</label>
                  <select
                    className="gwe-flat-select w-100"
                    value={bannerForm.placement}
                    onChange={(e) => setBannerForm({ ...bannerForm, placement: e.target.value })}
                  >
                    {BANNER_PLACEMENTS.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="small fw-bold d-block mb-1">Publication Status</label>
                  <select
                    className="gwe-flat-select w-100"
                    value={bannerForm.status}
                    onChange={(e) => setBannerForm({ ...bannerForm, status: e.target.value })}
                  >
                    <option value="Published">Published</option>
                    <option value="Scheduled">Scheduled</option>
                    <option value="Draft">Draft</option>
                    <option value="Paused">Paused</option>
                    <option value="Archived">Archived</option>
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="small fw-bold d-block mb-1">Display Priority</label>
                  <input
                    type="number"
                    className="gwe-flat-input w-100"
                    value={bannerForm.display_order}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, display_order: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Main Headline *</label>
                  <input
                    type="text"
                    required
                    className="gwe-flat-input w-100"
                    value={bannerForm.headline}
                    onChange={(e) => setBannerForm({ ...bannerForm, headline: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Subtitle / Offer Summary</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={bannerForm.subtitle}
                    onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                  />
                </div>

                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">CTA Button Text</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={bannerForm.cta_text}
                    onChange={(e) => setBannerForm({ ...bannerForm, cta_text: e.target.value })}
                  />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Destination URL</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={bannerForm.destination_url}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, destination_url: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-4">
                  <label className="small fw-bold d-block mb-1">Associated Campaign</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={bannerForm.campaign_name}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, campaign_name: e.target.value })
                    }
                  />
                </div>

                {/* Desktop, Tablet & Mobile Image Uploads */}
                <div className="col-12">
                  <div className="gwe-form-section-title">2. Responsive Imagery (Desktop / Tablet / Mobile)</div>
                </div>
                <div className="col-md-4">
                  <MinioImageUploader
                    label="Desktop Banner Image (JPG/PNG/WebP)"
                    value={bannerForm.desktop_image}
                    entityType="banner"
                    entityId={bannerForm.id}
                    compact
                    onChange={(url) => setBannerForm({ ...bannerForm, desktop_image: url })}
                  />
                </div>
                <div className="col-md-4">
                  <MinioImageUploader
                    label="Tablet Banner Image"
                    value={bannerForm.tablet_image}
                    entityType="banner"
                    entityId={bannerForm.id}
                    compact
                    onChange={(url) => setBannerForm({ ...bannerForm, tablet_image: url })}
                  />
                </div>
                <div className="col-md-4">
                  <MinioImageUploader
                    label="Mobile Banner Image"
                    value={bannerForm.mobile_image}
                    entityType="banner"
                    entityId={bannerForm.id}
                    compact
                    onChange={(url) => setBannerForm({ ...bannerForm, mobile_image: url })}
                  />
                </div>

                {/* Appearance & Overlay Customization */}
                <div className="col-12">
                  <div className="gwe-form-section-title">3. Positioning, Overlay &amp; CTA Styling</div>
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Text Alignment</label>
                  <select
                    className="gwe-flat-select w-100"
                    value={bannerForm.text_alignment}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, text_alignment: e.target.value })
                    }
                  >
                    <option value="left">Left Aligned</option>
                    <option value="center">Center Aligned</option>
                    <option value="right">Right Aligned</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Image Focal Point</label>
                  <select
                    className="gwe-flat-select w-100"
                    value={bannerForm.focal_point}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, focal_point: e.target.value })
                    }
                  >
                    <option value="center center">Center</option>
                    <option value="top center">Top Center</option>
                    <option value="center right">Right Focus</option>
                    <option value="center left">Left Focus</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">
                    Overlay Opacity ({bannerForm.overlay_opacity})
                  </label>
                  <input
                    type="range"
                    min="0.2"
                    max="0.95"
                    step="0.05"
                    className="w-100 mt-2"
                    value={bannerForm.overlay_opacity}
                    onChange={(e) =>
                      setBannerForm({
                        ...bannerForm,
                        overlay_opacity: parseFloat(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">CTA Button Background</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={bannerForm.cta_bg_color}
                    onChange={(e) =>
                      setBannerForm({ ...bannerForm, cta_bg_color: e.target.value })
                    }
                  />
                </div>

                {/* Publication Schedule */}
                <div className="col-12">
                  <div className="gwe-form-section-title">4. Publication Schedule</div>
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">
                    Publication Start Date/Time (ISO)
                  </label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    placeholder="2026-11-01T00:00:00Z"
                    value={bannerForm.start_at || ''}
                    onChange={(e) => setBannerForm({ ...bannerForm, start_at: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">
                    Publication Expiry Date/Time (ISO)
                  </label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    placeholder="2027-03-31T23:59:59Z"
                    value={bannerForm.end_at || ''}
                    onChange={(e) => setBannerForm({ ...bannerForm, end_at: e.target.value })}
                  />
                </div>

                <div className="col-12 d-flex justify-content-end gap-2 mt-3">
                  <button
                    type="button"
                    className="gwe-solid-btn"
                    onClick={() => setBannerModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="gwe-solid-btn is-primary">
                    Save &amp; Sync Banner to Storefront
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL 2: PRODUCT CREATE / EDIT MODAL
          ==================================================================== */}
      {productModalOpen && editingProduct && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProductModalOpen(false);
          }}
        >
          <div className="gwe-admin-modal-wide">
            <div className="gwe-panel-header mb-3">
              <h4>{editingProduct.id ? `Edit ${editingProduct.name}` : 'Add New Product'}</h4>
              <button
                type="button"
                className="gwe-action-btn"
                onClick={() => setProductModalOpen(false)}
              >
                <IconClose size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveProduct}>
              <div className="row g-3">
                <div className="col-12">
                  <div className="gwe-form-section-title">1. General Information</div>
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    className="gwe-flat-input w-100"
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    className="gwe-flat-input w-100"
                    value={editingProduct.sku}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Capacity Label</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={editingProduct.capacity_label || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, capacity_label: e.target.value })
                    }
                  />
                </div>

                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Category</label>
                  <select
                    className="gwe-flat-select w-100"
                    value={editingProduct.category_id}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category_id: Number(e.target.value),
                      })
                    }
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-12">
                  <div className="gwe-form-section-title d-flex justify-content-between align-items-center">
                    <span>2. Pricing &amp; Profitability</span>
                    {(() => {
                      const price = Number(editingProduct.sale_price || editingProduct.regular_price || 0);
                      const cost = Number(editingProduct.cost_price || 0);
                      const margin = price > 0 ? (((price - cost) / price) * 100).toFixed(1) : '0.0';
                      return (
                        <span className={`gwe-trend-pill ${Number(margin) >= 0 ? 'up' : 'down'}`}>
                          Live margin: {margin}% • Profit {formatZMW(price - cost)}
                        </span>
                      );
                    })()}
                  </div>
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Regular Price (ZMW) *</label>
                  <input
                    type="number"
                    required
                    className="gwe-flat-input w-100"
                    value={editingProduct.regular_price}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        regular_price: e.target.value,
                        clear_discount: false,
                      })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Sale Price (ZMW)</label>
                  <input
                    type="number"
                    className="gwe-flat-input w-100"
                    placeholder="Auto-detected if price reduced"
                    value={editingProduct.sale_price || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        sale_price: e.target.value,
                        clear_discount: !e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Cost Price (ZMW) *</label>
                  <input
                    type="number"
                    required
                    className="gwe-flat-input w-100"
                    value={editingProduct.cost_price}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, cost_price: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Storefront Visibility</label>
                  <select
                    className="gwe-flat-select w-100"
                    value={editingProduct.status || 'published'}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, status: e.target.value })
                    }
                  >
                    <option value="published">Visible on Shop (Published)</option>
                    <option value="hidden">Hidden from Shop</option>
                  </select>
                </div>

                {(() => {
                  const origReg = Number(editingProduct._original_regular_price || 0);
                  const curReg = Number(editingProduct.regular_price || 0);
                  const curSale = Number(editingProduct.sale_price || 0);
                  const isAutoReduced =
                    !editingProduct.clear_discount &&
                    editingProduct.id &&
                    origReg > 0 &&
                    curReg > 0 &&
                    curReg < origReg &&
                    (!curSale || curSale === Number(editingProduct._original_sale_price || 0));
                  const wasPrice = isAutoReduced ? origReg : curReg;
                  const nowPrice = isAutoReduced ? curReg : curSale;
                  if (nowPrice > 0 && wasPrice > nowPrice) {
                    const diff = wasPrice - nowPrice;
                    const pct = Math.round((diff / wasPrice) * 100);
                    return (
                      <div className="col-12">
                        <div
                          className="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 rounded"
                          style={{
                            background: 'rgba(16, 185, 129, 0.1)',
                            border: '1px solid rgba(16, 185, 129, 0.3)',
                            fontSize: 12.5,
                          }}
                        >
                          <span>
                            <i className="fas fa-tags text-success me-1"></i>
                            <strong>Discount Detected:</strong> Was{' '}
                            <del>{formatZMW(wasPrice)}</del> → Now{' '}
                            <strong>{formatZMW(nowPrice)}</strong> (Customer Saves{' '}
                            <strong>{formatZMW(diff)}</strong> / <strong>{pct}% OFF</strong>)
                          </span>
                          <button
                            type="button"
                            className="gwe-action-btn py-0 px-2"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                regular_price: nowPrice,
                                sale_price: '',
                                _original_regular_price: nowPrice,
                                clear_discount: true,
                              })
                            }
                          >
                            Remove Discount (Keep {formatZMW(nowPrice)} as Base Price)
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}

                <div className="col-12">
                  <div className="gwe-form-section-title">3. Inventory &amp; Media</div>
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    className="gwe-flat-input w-100"
                    value={editingProduct.stock_quantity}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stock_quantity: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-3">
                  <label className="small fw-bold d-block mb-1">Min Stock Alert Level</label>
                  <input
                    type="number"
                    className="gwe-flat-input w-100"
                    value={editingProduct.min_stock_level}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, min_stock_level: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <MinioImageUploader
                    label="1. Main Product Picture (Primary Card Image)"
                    value={editingProduct.main_image}
                    entityType="product"
                    entityId={editingProduct.id}
                    compact
                    onChange={(url) => setEditingProduct({ ...editingProduct, main_image: url })}
                  />
                </div>

                <div className="col-12">
                  <MinioImageUploader
                    label="2. Additional Product Pictures (Multi-Select / Drag & Drop for Preview & Details Gallery)"
                    value=""
                    multiple
                    entityType="gallery"
                    entityId={editingProduct.id}
                    compact
                    onMultiUpload={(urls) => {
                      const existing = Array.isArray(editingProduct.gallery)
                        ? editingProduct.gallery
                        : [];
                      const merged = Array.from(new Set([...existing, ...urls]));
                      setEditingProduct({ ...editingProduct, gallery: merged });
                    }}
                    onChange={(url) => {
                      if (!url) return;
                      const existing = Array.isArray(editingProduct.gallery)
                        ? editingProduct.gallery
                        : [];
                      if (!existing.includes(url)) {
                        setEditingProduct({ ...editingProduct, gallery: [...existing, url] });
                      }
                    }}
                  />
                  {Array.isArray(editingProduct.gallery) && editingProduct.gallery.length > 0 && (
                    <div className="mt-2">
                      <small className="text-muted fw-bold d-block mb-1">
                        Gallery Pictures ({editingProduct.gallery.length}) — Shown in Quick View &amp; Product Details:
                      </small>
                      <div className="d-flex flex-wrap gap-2">
                        {editingProduct.gallery.map((gUrl, gIdx) => (
                          <div
                            key={`${gUrl}-${gIdx}`}
                            className="position-relative border rounded p-1 d-flex flex-column align-items-center"
                            style={{ width: 88, background: 'rgba(148,163,184,0.08)' }}
                          >
                            <img
                              src={gUrl}
                              alt={`Gallery ${gIdx + 1}`}
                              style={{
                                width: 76,
                                height: 58,
                                objectFit: 'cover',
                                borderRadius: 4,
                              }}
                            />
                            <div className="d-flex justify-content-between w-100 mt-1 gap-1">
                              <button
                                type="button"
                                className="gwe-action-btn py-0 px-1 flex-fill"
                                style={{ fontSize: 10 }}
                                title="Set as Main Picture"
                                onClick={() =>
                                  setEditingProduct({
                                    ...editingProduct,
                                    main_image: gUrl,
                                  })
                                }
                              >
                                {editingProduct.main_image === gUrl ? '★ Main' : 'Set Main'}
                              </button>
                              <button
                                type="button"
                                className="gwe-action-btn py-0 px-1 text-danger"
                                style={{ fontSize: 10 }}
                                title="Remove from gallery"
                                onClick={() =>
                                  setEditingProduct({
                                    ...editingProduct,
                                    gallery: editingProduct.gallery.filter((_, i) => i !== gIdx),
                                  })
                                }
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="col-12">
                  <label className="small fw-bold d-block mb-1">Short Description</label>
                  <textarea
                    rows="2"
                    className="gwe-flat-input w-100"
                    value={editingProduct.short_description}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        short_description: e.target.value,
                      })
                    }
                  ></textarea>
                </div>

                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Image Alt Text (SEO)</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    placeholder="Descriptive alt text for search & accessibility"
                    value={editingProduct.image_alt || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        image_alt: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">Product Condition (Schema.org)</label>
                  <select
                    className="gwe-flat-input w-100"
                    value={editingProduct.product_condition || 'NewCondition'}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        product_condition: e.target.value,
                      })
                    }
                  >
                    <option value="NewCondition">New</option>
                    <option value="RefurbishedCondition">Refurbished</option>
                    <option value="UsedCondition">Used</option>
                  </select>
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">SEO Title</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={editingProduct.seo_title || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        seo_title: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="small fw-bold d-block mb-1">SEO Keywords</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    value={editingProduct.seo_keywords || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        seo_keywords: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="small fw-bold d-block mb-1">SEO Meta Description</label>
                  <textarea
                    rows="2"
                    className="gwe-flat-input w-100"
                    value={editingProduct.seo_description || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        seo_description: e.target.value,
                      })
                    }
                  ></textarea>
                </div>
                <div className="col-12">
                  <label className="small fw-bold d-block mb-1">Canonical URL Override</label>
                  <input
                    type="text"
                    className="gwe-flat-input w-100"
                    placeholder="/products/..."
                    value={editingProduct.canonical_url || ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        canonical_url: e.target.value,
                      })
                    }
                  />
                </div>

                <div className="col-12 d-flex justify-content-end gap-2 mt-3">
                  <button
                    type="button"
                    className="gwe-solid-btn"
                    onClick={() => setProductModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="gwe-solid-btn is-primary">
                    Save Product to Database
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <AdminStaffPasswordModal
        staffUser={resetPwStaffUser}
        apiRequest={apiRequest}
        showNotice={showNotice}
        onClose={() => setResetPwStaffUser(null)}
      />

      {/* ====================================================================
          MODAL 3: ORDER FULFILMENT, TIMELINE, INVOICE & REFUND DRAWER
          ==================================================================== */}
      {selectedOrder && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="gwe-admin-modal-wide">
            <div className="gwe-panel-header mb-3">
              <div>
                <h4>
                  Order {selectedOrder.order_number} — {selectedOrder.customer_name}
                </h4>
                <small>
                  Placed {selectedOrder.created_at} • Payment Ref:{' '}
                  <code>{selectedOrder.payment_reference}</code>
                </small>
              </div>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="gwe-solid-btn"
                  onClick={async () => {
                    try {
                      const res = await apiRequest(`/orders/${selectedOrder.id}/send-receipt`, {
                        method: 'POST',
                      });
                      showNotice(
                        res.sent
                          ? `Emailed order/receipt to ${res.to_email}`
                          : `Email queued (${res.mode}) for ${res.to_email}`,
                        { category: 'updated' }
                      );
                    } catch (err) {
                      showNotice(err.message || 'Could not send receipt email', 'error');
                    }
                  }}
                >
                  <i className="fas fa-envelope me-1"></i> Email Order / Receipt
                </button>
                <button
                  type="button"
                  className="gwe-solid-btn"
                  onClick={() => window.print()}
                >
                  <i className="fas fa-print me-1"></i> Print ZRA Tax Invoice / Packing Slip
                </button>
                <button
                  type="button"
                  className="gwe-action-btn"
                  onClick={() => setSelectedOrder(null)}
                >
                  <IconClose size={18} />
                </button>
              </div>
            </div>

            {/* Order Lifecycle Stepper */}
            {(() => {
              const steps = ['Pending Payment', 'Confirmed', 'Processing', 'Packed', 'Ready for Dispatch', 'Shipped', 'Delivered'];
              const currentIdx = steps.indexOf(selectedOrder.order_status);
              return (
                <div className="gwe-order-stepper">
                  {steps.map((st, idx) => (
                    <div
                      key={st}
                      className={`gwe-order-step ${
                        idx === currentIdx ? 'is-active' : currentIdx > idx ? 'is-done' : ''
                      }`}
                    >
                      {currentIdx > idx ? '✓ ' : `${idx + 1}. `}
                      {st}
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <div className="gwe-flat-box h-100">
                  <h6>Customer &amp; Delivery Address</h6>
                  <p className="small mb-1">
                    <strong>{selectedOrder.customer_name}</strong> ({selectedOrder.customer_company}
                    )
                  </p>
                  <p className="small mb-1">{selectedOrder.customer_phone}</p>
                  <p className="small mb-1">{selectedOrder.customer_email}</p>
                  <p className="small mb-0">
                    <strong>Ship To:</strong> {selectedOrder.delivery_address},{' '}
                    {selectedOrder.delivery_city}
                  </p>
                </div>
              </div>

              <div className="col-md-4">
                <div className="gwe-flat-box h-100">
                  <h6>Update Fulfilment &amp; Payment Status</h6>
                  <div className="mb-2">
                    <label className="small fw-bold d-block mb-1">Order Fulfilment Status</label>
                    <select
                      className="gwe-flat-select w-100"
                      value={selectedOrder.order_status}
                      onChange={(e) =>
                        handleUpdateOrderStatus(selectedOrder.id, {
                          order_status: e.target.value,
                        })
                      }
                    >
                      {[
                        'Pending Payment',
                        'Payment Processing',
                        'Confirmed',
                        'Processing',
                        'Packed',
                        'Ready for Dispatch',
                        'Shipped',
                        'Delivered',
                        'Cancelled',
                        'Partially Refunded',
                        'Refunded',
                      ].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="small fw-bold d-block mb-1">Payment Status</label>
                    <select
                      className="gwe-flat-select w-100"
                      value={selectedOrder.payment_status}
                      onChange={(e) =>
                        handleUpdateOrderStatus(selectedOrder.id, {
                          payment_status: e.target.value,
                        })
                      }
                    >
                      <option value="Pending">Pending</option>
                      <option value="Paid">Paid (Verified)</option>
                      <option value="Partially Refunded">Partially Refunded</option>
                      <option value="Refunded">Refunded</option>
                      <option value="Failed">Failed</option>
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="small fw-bold d-block mb-1">Courier Tracking #</label>
                    <div className="d-flex gap-1">
                      <input
                        type="text"
                        className="gwe-flat-input flex-grow-1"
                        value={selectedOrder.tracking_number || ''}
                        onChange={(e) =>
                          setSelectedOrder({ ...selectedOrder, tracking_number: e.target.value })
                        }
                      />
                      <button
                        type="button"
                        className="gwe-action-btn"
                        onClick={() =>
                          handleUpdateOrderStatus(selectedOrder.id, {
                            tracking_number: selectedOrder.tracking_number || '',
                            internal_notes: selectedOrder.internal_notes || '',
                          })
                        }
                      >
                        Save
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="small fw-bold d-block mb-1">Internal Fulfilment Notes</label>
                    <input
                      type="text"
                      className="gwe-flat-input w-100"
                      placeholder="Dispatch / calibration notes..."
                      value={selectedOrder.internal_notes || ''}
                      onChange={(e) =>
                        setSelectedOrder({ ...selectedOrder, internal_notes: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="col-md-4">
                <div className="gwe-flat-box h-100">
                  <h6>Order Financial Summary</h6>
                  <div className="d-flex justify-content-between small mb-1">
                    <span>Subtotal:</span>
                    <strong>{formatZMW(selectedOrder.subtotal)}</strong>
                  </div>
                  <div className="d-flex justify-content-between small mb-1">
                    <span>Discount:</span>
                    <span>−{formatZMW(selectedOrder.discount_amount)}</span>
                  </div>
                  <div className="d-flex justify-content-between small mb-1">
                    <span>ZRA VAT (16%):</span>
                    <span>{formatZMW(selectedOrder.tax_amount)}</span>
                  </div>
                  <div className="d-flex justify-content-between small mb-2">
                    <span>Shipping:</span>
                    <span>{formatZMW(selectedOrder.shipping_fee)}</span>
                  </div>
                  <div className="d-flex justify-content-between pt-2 border-top">
                    <strong>Total:</strong>
                    <strong className="text-danger">{formatZMW(selectedOrder.total_amount)}</strong>
                  </div>
                  {(selectedOrder.payment_status === 'Paid' ||
                    selectedOrder.payment_status === 'Partially Refunded') && (
                    <button
                      type="button"
                      className="gwe-action-btn is-red w-100 mt-2"
                      onClick={async () => {
                        if (
                          !await confirmAction(
                            `Issue full refund of ${formatZMW(selectedOrder.total_amount)} for ${selectedOrder.order_number} and restock inventory?`
                          )
                        )
                          return;
                        try {
                          await apiRequest('/payments', {
                            method: 'POST',
                            body: JSON.stringify({
                              action: 'refund',
                              order_id: selectedOrder.id,
                              amount: selectedOrder.total_amount,
                              reason: 'Admin processed customer refund & restocked inventory',
                              restock_items: true,
                            }),
                          });
                          showNotice(`Refunded ${selectedOrder.order_number}`);
                          setSelectedOrder(null);
                          loadAllAdminData();
                        } catch (err) {
                          showNotice(`Refund Error: ${err.message}`);
                        }
                      }}
                    >
                      Issue Refund &amp; Restock Inventory
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Order Items Table */}
            <table className="gwe-table mb-3">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>SKU</th>
                  <th>Qty</th>
                  <th>Unit Price</th>
                  <th className="text-end">Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(selectedOrder.items || []).map((item) => (
                  <tr key={item.id}>
                    <td>
                      <strong>{item.product_name}</strong>
                      {item.variant_name && (
                        <small className="d-block text-muted">{item.variant_name}</small>
                      )}
                    </td>
                    <td>
                      <code>{item.sku}</code>
                    </td>
                    <td>{item.quantity}</td>
                    <td>{formatZMW(item.unit_price)}</td>
                    <td className="text-end">
                      <strong>{formatZMW(item.line_total)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Order Status Audit Timeline */}
            <div className="gwe-flat-box">
              <h6>Order Fulfilment Timeline</h6>
              <div className="d-flex flex-wrap gap-3 mt-2">
                {(selectedOrder.timeline || []).map((t, idx) => (
                  <div key={idx} className="small">
                    <span className="gwe-status-tag is-info me-1">{t.status}</span>
                    <strong>{t.actor}</strong> — <span>{t.note}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          MODAL 4: STAFF ROLE / JWT AUTH LOGIN MODAL
          ==================================================================== */}
      {loginModalOpen && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLoginModalOpen(false);
          }}
        >
          <div className="gwe-admin-modal-wide" style={{ maxWidth: '480px' }}>
            <div className="gwe-panel-header mb-3">
              <h5>Enterprise Staff JWT Authentication</h5>
              <button
                type="button"
                className="gwe-action-btn"
                onClick={() => setLoginModalOpen(false)}
              >
                <IconClose size={18} />
              </button>
            </div>
            {loginError && <div className="alert alert-danger py-2 small">{loginError}</div>}
            <form onSubmit={handleLogin}>
              <div className="mb-2">
                <label className="small fw-bold d-block mb-1">Staff Account Email</label>
                <input
                  type="email"
                  required
                  className="gwe-flat-input w-100"
                  placeholder="Enter staff email address"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                />
              </div>
              <div className="mb-3">
                <label className="small fw-bold d-block mb-1">Password</label>
                <input
                  type="password"
                  required
                  className="gwe-flat-input w-100"
                  placeholder="Enter password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                />
              </div>
              <button type="submit" className="gwe-solid-btn is-primary w-100">
                Sign In &amp; Rotate JWT Token
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
