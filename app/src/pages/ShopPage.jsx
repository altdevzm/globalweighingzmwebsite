import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest, formatZMW } from '../services/api';
import { useCart } from '../context/CartContext';
import { useActionFeedback } from '../context/ActionFeedbackContext';
import { IconArrowRight, IconSearch, IconClose } from '../components/Icons';
import { downloadProductDatasheet } from '../utils/datasheetGenerator';
import { applyPageSEO, buildAbsoluteUrl, buildProductSchema, initAnalytics, trackSeoEvent } from '../utils/seo';

export default function ShopPage({ onOpenQuote }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { notifyAction, confirmAction } = useActionFeedback();
  const {
    items: cartItems,
    cartOpen,
    setCartOpen,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalCount,
    subtotal,
  } = useCart();

  const [products, setProducts] = useState([]);
  const [taxConfig, setTaxConfig] = useState({ tax_regime: 'VAT', tax_rate: 16, tax_pricing_mode: 'exclusive' });
  const [categories, setCategories] = useState([]);
  const [banners, setBanners] = useState([]);
  const [shippingZones, setShippingZones] = useState([]);
  const [storefrontSeo, setStorefrontSeo] = useState(null);
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState(searchParams.get('category') || 'all');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const [debouncedQuery, setDebouncedQuery] = useState(searchParams.get('q') || '');
  const [sortBy, setSortBy] = useState('featured');
  const [viewMode, setViewMode] = useState('grid');
  const [priceRange, setPriceRange] = useState('all');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [onSaleOnly, setOnSaleOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState(null);
  const [quickViewImgIdx, setQuickViewImgIdx] = useState(0);
  const [selectedVariantMap, setSelectedVariantMap] = useState({});

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(searchQuery), 160);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Helper: generates responsive MinIO srcSet (thumb 300w, medium 800w, optimized 1600w) + explicit dimensions to prevent CLS
  const getResponsiveMediaProps = (imgUrl) => {
    const m = typeof imgUrl === 'string' && imgUrl.match(/^(\/api\/v1\/media\/[a-f0-9]+)\//i);
    if (m) {
      const base = m[1];
      return {
        src: `${base}/medium.webp`,
        srcSet: `${base}/thumb.webp 300w, ${base}/medium.webp 800w, ${base}/optimized.webp 1400w`,
        sizes: '(max-width: 640px) 46vw, (max-width: 991px) 45vw, 320px',
      };
    }
    return { src: imgUrl };
  };

  // Checkout Modal & Coupon States
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [orderTrackerInput, setOrderTrackerInput] = useState('');
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [trackerError, setTrackerError] = useState('');
  const [trackerModalOpen, setTrackerModalOpen] = useState(false);
  const [trackerLoading, setTrackerLoading] = useState(false);

  const [checkoutForm, setCheckoutForm] = useState({
    customer_name: '',
    customer_company: '',
    customer_email: '',
    customer_phone: '',
    tpin: '',
    delivery_city: 'Lusaka',
    delivery_province: 'Lusaka Province',
    delivery_address: '',
    shipping_method: 'Same/Next-Day Technical Delivery',
    payment_method: 'MTN Mobile Money',
    notes: '',
  });
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [createdOrder, setCreatedOrder] = useState(null);
  const [orderError, setOrderError] = useState('');
  const [lipilaPolling, setLipilaPolling] = useState(false);
  const [lipilaStatusMsg, setLipilaStatusMsg] = useState('');
  const [lipilaFailureCode, setLipilaFailureCode] = useState(null);
  const [lipilaWaitSeconds, setLipilaWaitSeconds] = useState(120);
  const [lipilaTimedOut, setLipilaTimedOut] = useState(false);
  const [homeRedirectSeconds, setHomeRedirectSeconds] = useState(null);

  const handleCheckLipilaStatus = async (refId, silent = false) => {
    if (!refId) return;
    if (!silent) {
      setLipilaPolling(true);
      setLipilaStatusMsg('');
    }
    try {
      const res = await apiRequest(`/public/payments/lipila/status/${encodeURIComponent(refId)}`);
      if (!silent || res.payment_status === 'Paid' || res.status === 'Successful' || res.payment_status === 'Failed' || res.status === 'Failed') {
        setLipilaStatusMsg(res.message || `Status: ${res.status}`);
      }
      if (res.payment_status === 'Paid' || res.status === 'Successful') {
        setLipilaTimedOut(false);
        setLipilaFailureCode(null);
        clearCart();
        setAppliedCoupon(null);
        setCreatedOrder((prev) =>
          prev
            ? {
                ...prev,
                payment_status: 'Paid',
                order_status: res.order_status || 'Confirmed',
                tracking_number: res.tracking_number || prev.tracking_number,
              }
            : prev
        );
        setHomeRedirectSeconds(5);
        notifyAction({
          title: 'Payment Complete & Order Confirmed',
          message: `Lipila payment verified for order ${res.order_number || ''}!`,
          category: 'submitted',
        });
      } else if (res.payment_status === 'Failed' || res.status === 'Failed') {
        setLipilaTimedOut(false);
        setLipilaFailureCode(res.failure_code || 'FAILED');
        setLipilaStatusMsg(res.message || 'Mobile Money payment failed.');
        setCreatedOrder((prev) => (prev ? { ...prev, payment_status: 'Failed' } : prev));
      }
    } catch (err) {
      if (!silent) setLipilaStatusMsg(err.message);
    } finally {
      if (!silent) setLipilaPolling(false);
    }
  };

  // Real-time automatic Lipila status listener while awaiting customer PIN confirmation
  useEffect(() => {
    if (
      !checkoutOpen ||
      !createdOrder ||
      createdOrder.payment_status !== 'Pending' ||
      !createdOrder.payment_reference ||
      lipilaTimedOut
    ) {
      return undefined;
    }
    const pollId = setInterval(() => {
      handleCheckLipilaStatus(createdOrder.payment_reference, true);
    }, 3000);
    const tickId = setInterval(() => {
      setLipilaWaitSeconds((prev) => {
        if (prev <= 1) {
          setLipilaTimedOut(true);
          setLipilaFailureCode('TIMEOUT');
          setLipilaStatusMsg(
            'Payment prompt timed out on your phone. If you entered your PIN late, click "Check Payment Status", or try again.'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      clearInterval(pollId);
      clearInterval(tickId);
    };
  }, [checkoutOpen, createdOrder?.payment_reference, createdOrder?.payment_status, lipilaTimedOut]);

  // Auto-redirect back to homepage after payment is confirmed
  useEffect(() => {
    if (homeRedirectSeconds === null) return undefined;
    if (homeRedirectSeconds <= 0) {
      setCheckoutOpen(false);
      setCreatedOrder(null);
      setHomeRedirectSeconds(null);
      navigate('/');
      return undefined;
    }
    const timer = setTimeout(() => {
      setHomeRedirectSeconds((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [homeRedirectSeconds, navigate]);

  const handleSandboxCompletePayment = async (refId) => {
    if (!refId) return;
    setLipilaPolling(true);
    try {
      const res = await apiRequest(`/public/payments/lipila/sandbox-complete/${encodeURIComponent(refId)}`, {
        method: 'POST',
      });
      setLipilaStatusMsg(res.message);
      setCreatedOrder((prev) =>
        prev
          ? { ...prev, payment_status: 'Paid', order_status: res.order_status || 'Confirmed' }
          : prev
      );
      notifyAction({
        title: 'Sandbox Payment Confirmed',
        message: `Order ${res.order_number} marked as Paid.`,
        category: 'submitted',
      });
    } catch (err) {
      setLipilaStatusMsg(err.message);
      notifyAction({ title: 'Sandbox Error', message: err.message, category: 'error' });
    } finally {
      setLipilaPolling(false);
    }
  };

  // Track ?campaign=ID attribution visits (impressions & clicks)
  useEffect(() => {
    const cid = searchParams.get('campaign');
    if (cid && /^\d+$/.test(cid)) {
      sessionStorage.setItem('gwe_active_campaign_id', cid);
      apiRequest(`/public/campaigns/${cid}/track`, {
        method: 'POST',
        body: JSON.stringify({ event_type: 'click' }),
      }).catch(() => {});
      apiRequest(`/public/campaigns/${cid}/track`, {
        method: 'POST',
        body: JSON.stringify({ event_type: 'impression' }),
      }).catch(() => {});
    }
  }, [searchParams]);

  // Public Customer Account Self-Service Modal State
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [accountTab, setAccountTab] = useState('lookup');
  const [accountEmailInput, setAccountEmailInput] = useState('');
  const [accountVerifyInput, setAccountVerifyInput] = useState('');
  const [customerAccount, setCustomerAccount] = useState(null);
  const [accountError, setAccountError] = useState('');
  const [accountSavedMsg, setAccountSavedMsg] = useState('');
  const [registerForm, setRegisterForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    company_name: '',
    tpin: '',
    city: 'Lusaka',
    address: '',
  });

  const handleLoadCustomerAccount = async (e) => {
    if (e) e.preventDefault();
    if (!accountEmailInput.trim()) return;
    setAccountError('');
    setAccountSavedMsg('');
    try {
      const res = await apiRequest('/public/customer/account', {
        method: 'POST',
        body: JSON.stringify({
          email: accountEmailInput.trim(),
          verification: accountVerifyInput.trim(),
        }),
      });
      setCustomerAccount(res);
    } catch (err) {
      setCustomerAccount(null);
      setAccountError(err.message);
    }
  };

  const handleRegisterCustomerProfile = async (e) => {
    e.preventDefault();
    setAccountError('');
    setAccountSavedMsg('');
    try {
      const res = await apiRequest('/public/customer/account', {
        method: 'POST',
        body: JSON.stringify({
          action: 'register',
          ...registerForm,
        }),
      });
      setCustomerAccount(res);
      setAccountEmailInput(res.customer.email);
      setAccountTab('lookup');
      setAccountSavedMsg('Profile created! Your details are ready for faster checkout.');
      notifyAction({
        title: 'Customer Profile Created',
        message: `Created profile for ${res.customer.full_name}`,
        category: 'created',
      });
      setCheckoutForm((prev) => ({
        ...prev,
        customer_name: res.customer.full_name || prev.customer_name,
        customer_company: res.customer.company_name || prev.customer_company,
        customer_email: res.customer.email || prev.customer_email,
        customer_phone: res.customer.phone || prev.customer_phone,
        tpin: res.customer.tpin || prev.tpin,
        delivery_city: res.customer.city || prev.delivery_city,
        delivery_address: res.customer.address || prev.delivery_address,
      }));
    } catch (err) {
      setAccountError(err.message);
    }
  };

  const handleUpdateCustomerProfile = async (e) => {
    e.preventDefault();
    if (!customerAccount?.customer) return;
    setAccountError('');
    setAccountSavedMsg('');
    try {
      const res = await apiRequest('/public/customer/account', {
        method: 'POST',
        body: JSON.stringify({
          action: 'update_profile',
          verification: accountVerifyInput.trim() || customerAccount.customer.phone || '',
          ...customerAccount.customer,
        }),
      });
      setCustomerAccount(res);
      setAccountSavedMsg('Account profile and default delivery address updated.');
      notifyAction({
        title: 'Profile Updated',
        message: 'Account profile and default delivery address saved.',
        category: 'updated',
      });
    } catch (err) {
      setAccountError(err.message);
    }
  };

  useEffect(() => {
    let mounted = true;
    async function loadStorefront() {
      setLoading(true);
      try {
        const [prodRes, catRes, banRes, zoneRes, seoRes, taxRes] = await Promise.all([
          apiRequest('/public/products?status=published'),
          apiRequest('/public/categories'),
          apiRequest('/public/banners'),
          apiRequest('/public/shipping/zones'),
          apiRequest('/public/seo').catch(() => null),
          apiRequest('/public/tax-config').catch(() => null),
        ]);
        if (!mounted) return;
        setProducts(prodRes.items || []);
        setCategories(catRes || []);
        const activeBanners = banRes.items || [];
        setBanners(activeBanners);
        setShippingZones(zoneRes || []);
        if (seoRes) setStorefrontSeo(seoRes);
        if (taxRes) setTaxConfig(taxRes);

        // Resume Card checkout status check if returning from Lipila 3DS redirect
        try {
          const pendingRaw = localStorage.getItem('gwe_pending_card_order');
          if (pendingRaw) {
            const pendingCard = JSON.parse(pendingRaw);
            localStorage.removeItem('gwe_pending_card_order');
            if (pendingCard?.payment_reference) {
              setCreatedOrder({
                ...pendingCard,
                payment_status: 'Pending',
                lipila: { mode: 'live_api', paymentType: 'Card' },
              });
              setCheckoutOpen(true);
              handleCheckLipilaStatus(pendingCard.payment_reference);
            }
          }
        } catch (_e) {}

        // Track impression once per session for published banners
        activeBanners.forEach((b) => {
          const impKey = `gw_ban_imp_${b.id}`;
          if (!sessionStorage.getItem(impKey)) {
            sessionStorage.setItem(impKey, '1');
            apiRequest(`/public/banners/${b.id}/event`, {
              method: 'POST',
              body: JSON.stringify({ event_type: 'impression' }),
            }).catch(() => {});
          }
        });
      } catch (err) {
        console.error('Failed to load storefront data:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadStorefront();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!storefrontSeo) return;
    initAnalytics({
      ga4MeasurementId: storefrontSeo.ga4_measurement_id,
      gtmContainerId: storefrontSeo.gtm_container_id,
    });
    const domain = storefrontSeo.canonical_domain || 'https://globalweighingzm.com';
    const isSearch = Boolean((debouncedQuery || '').trim());
    const matchedCat = categories.find((c) => c.slug === activeCategory);

    if (quickViewProduct) {
      applyPageSEO({
        title: quickViewProduct.seo_title || `${quickViewProduct.name} | Global Weighing Shop Zambia`,
        description: quickViewProduct.seo_description || quickViewProduct.short_description,
        keywords: quickViewProduct.seo_keywords || '',
        pathname: `/shop?product=${quickViewProduct.slug}`,
        canonicalUrl: quickViewProduct.canonical_url || `/shop?product=${quickViewProduct.slug}`,
        canonicalDomain: domain,
        ogImage: quickViewProduct.main_image,
        ogType: 'product',
        googleVerification: storefrontSeo.google_site_verification,
        bingVerification: storefrontSeo.bing_site_verification,
        localBusiness: storefrontSeo.local_business,
        breadcrumbs: [
          { name: 'Home', path: '/' },
          { name: 'Shop', path: '/shop' },
          { name: quickViewProduct.name, path: `/shop?product=${quickViewProduct.slug}` },
        ],
        jsonLd: buildProductSchema(domain, quickViewProduct),
      });
      trackSeoEvent('view_item', {
        currency: 'ZMW',
        value: Number(quickViewProduct.effective_price || quickViewProduct.regular_price || 0),
        items: [{ item_id: quickViewProduct.sku, item_name: quickViewProduct.name }],
      });
      return;
    }

    const path = matchedCat ? `/shop?category=${matchedCat.slug}` : '/shop';
    applyPageSEO({
      title: matchedCat
        ? (matchedCat.seo_title || `${matchedCat.name} — Buy Online in Zambia | Global Weighing`)
        : 'Online Weighing Equipment Store Zambia (ZMW) | Global Weighing Equipments Ltd',
      description: matchedCat
        ? (matchedCat.seo_description || matchedCat.description || `Shop ZABS-certified ${matchedCat.name} in Zambia with Lipila Mobile Money & Card checkout.`)
        : 'Shop ZABS-certified weighbridges, industrial platform scales, retail POS scales, and agricultural scales in ZMW across Zambia.',
      keywords: matchedCat?.seo_keywords || 'buy scales Zambia, weighbridge price ZMW, Lipila scale shop Lusaka',
      pathname: path,
      canonicalUrl: matchedCat?.canonical_url || path,
      canonicalDomain: domain,
      ogImage: matchedCat?.image || storefrontSeo.og_image,
      googleVerification: storefrontSeo.google_site_verification,
      bingVerification: storefrontSeo.bing_site_verification,
      localBusiness: storefrontSeo.local_business,
      pageOverride: !matchedCat && !isSearch ? storefrontSeo.pages?.['/shop'] : null,
      robots: isSearch ? 'noindex, follow' : 'index, follow',
      breadcrumbs: [
        { name: 'Home', path: '/' },
        { name: 'Shop', path: '/shop' },
        ...(matchedCat ? [{ name: matchedCat.name, path }] : []),
      ],
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: matchedCat ? matchedCat.name : 'Global Weighing Online Store',
        url: buildAbsoluteUrl(domain, path),
      },
    });
    if (isSearch) {
      trackSeoEvent('search', { search_term: debouncedQuery.trim() });
    }
  }, [storefrontSeo, activeCategory, categories, debouncedQuery, quickViewProduct]);

  const handleBannerClick = (banner) => {
    apiRequest(`/public/banners/${banner.id}/event`, {
      method: 'POST',
      body: JSON.stringify({ event_type: 'click' }),
    }).catch(() => {});
  };

  const heroBanners = useMemo(
    () => banners.filter((b) => b.placement === 'homepage_hero'),
    [banners]
  );
  const stripBanners = useMemo(
    () => banners.filter((b) => b.placement === 'homepage_strip'),
    [banners]
  );
  const categoryBanners = useMemo(
    () => banners.filter((b) => b.placement === 'category_banner'),
    [banners]
  );

  const filteredProducts = useMemo(() => {
    let list = products.filter((p) => {
      const matchCat =
        activeCategory === 'all' ||
        p.category_slug === activeCategory ||
        String(p.category_id) === activeCategory;
      if (!matchCat) return false;

      const stockQty = Number(p.stock_quantity ?? p.available_stock ?? 0);
      if (inStockOnly && stockQty <= 0) return false;
      if (onSaleOnly && !(p.sale_price && p.regular_price > p.effective_price)) return false;

      const price = Number(p.effective_price || 0);
      if (priceRange === 'under-10000' && price >= 10000) return false;
      if (priceRange === '10000-50000' && (price < 10000 || price > 50000)) return false;
      if (priceRange === '50000-200000' && (price < 50000 || price > 200000)) return false;
      if (priceRange === 'over-200000' && price <= 200000) return false;

      const q = debouncedQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        (p.name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.short_description || '').toLowerCase().includes(q) ||
        (p.brand_name || '').toLowerCase().includes(q) ||
        (p.capacity_label || '').toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.effective_price - b.effective_price);
    } else if (sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.effective_price - a.effective_price);
    } else if (sortBy === 'savings') {
      list = [...list].sort(
        (a, b) =>
          (b.regular_price - b.effective_price) - (a.regular_price - a.effective_price)
      );
    } else if (sortBy === 'featured') {
      list = [...list].sort((a, b) => Number(b.is_featured) - Number(a.is_featured));
    }
    return list;
  }, [products, activeCategory, debouncedQuery, sortBy, priceRange, inStockOnly, onSaleOnly]);

  const activeFilterCount =
    (activeCategory !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (onSaleOnly ? 1 : 0);

  const resetAllFilters = () => {
    setActiveCategory('all');
    setSearchQuery('');
    setPriceRange('all');
    setInStockOnly(false);
    setOnSaleOnly(false);
    setSearchParams({});
  };

  // Calculate Checkout Totals
  const discountAmount = appliedCoupon ? appliedCoupon.discount_amount : 0;
  const isFreeShipping = appliedCoupon?.free_shipping || checkoutForm.shipping_method.includes('Pickup');
  const selectedZone =
    shippingZones.find((z) =>
      z.provinces_covered.toLowerCase().includes(checkoutForm.delivery_city.toLowerCase())
    ) || shippingZones[0];

  const shippingFee = useMemo(() => {
    if (isFreeShipping || subtotal === 0) return 0;
    if (!selectedZone) return 350;
    if (
      selectedZone.free_shipping_threshold_zmw &&
      subtotal >= selectedZone.free_shipping_threshold_zmw
    ) {
      return 0;
    }
    return selectedZone.flat_rate_zmw;
  }, [isFreeShipping, subtotal, selectedZone]);

  const taxableSubtotal = Math.max(0, subtotal - discountAmount);
  const vatRateNum = Number(taxConfig?.tax_rate ?? 16);
  const vatApplies = taxConfig?.tax_regime === 'VAT' && taxConfig?.tax_pricing_mode === 'exclusive' && vatRateNum > 0;
  const vatAmount = vatApplies ? Math.round(taxableSubtotal * (vatRateNum / 100) * 100) / 100 : 0;
  const taxDisplayLabel =
    taxConfig?.tax_regime === 'TOT'
      ? `Turnover Tax (TOT ${vatRateNum}% — Not Added)`
      : taxConfig?.tax_regime === 'None' || vatRateNum <= 0
        ? 'Zambia Tax (0%)'
        : taxConfig?.tax_pricing_mode === 'inclusive'
          ? `Zambia VAT (${vatRateNum}% Inclusive)`
          : `Zambia VAT (${vatRateNum}%)`;
  const grandTotal = Math.round((taxableSubtotal + vatAmount + shippingFee) * 100) / 100;

  const handleApplyCoupon = async (codeOverride) => {
    const codeToTest = (codeOverride || couponInput || '').trim().toUpperCase();
    if (!codeToTest) return;
    setCouponError('');
    try {
      const res = await apiRequest('/public/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: codeToTest, subtotal }),
      });
      setAppliedCoupon(res);
      setCouponInput(res.code);
      notifyAction({
        title: 'Coupon Applied',
        message: `Coupon "${res.code}" applied (−${formatZMW(res.discount_amount)})`,
        category: 'updated',
      });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err.message);
      notifyAction({
        title: 'Coupon Error',
        message: err.message,
        category: 'error',
      });
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (cartItems.length === 0) return;
    setSubmittingOrder(true);
    setOrderError('');
    try {
      const activeCampaignId = sessionStorage.getItem('gwe_active_campaign_id');
      const payload = {
        ...checkoutForm,
        coupon_code: appliedCoupon ? appliedCoupon.code : '',
        campaign_id: activeCampaignId && /^\d+$/.test(activeCampaignId) ? Number(activeCampaignId) : null,
        items: cartItems.map((i) => ({
          product_id: i.product_id,
          variant_id: i.variant_id,
          variant_name: i.variant_name,
          quantity: i.quantity,
        })),
      };
      const orderRes = await apiRequest('/public/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLipilaWaitSeconds(120);
      setLipilaTimedOut(false);
      setLipilaFailureCode(null);
      setLipilaStatusMsg('');
      setHomeRedirectSeconds(null);
      setCreatedOrder(orderRes);
      if (orderRes.lipila?.cardRedirectionUrl) {
        try {
          localStorage.setItem(
            'gwe_pending_card_order',
            JSON.stringify({
              order_number: orderRes.order_number,
              payment_reference: orderRes.payment_reference,
              customer_name: orderRes.customer_name,
              payment_method: orderRes.payment_method,
              total_amount: orderRes.total_amount,
            })
          );
        } catch (_e) {}
        window.location.href = orderRes.lipila.cardRedirectionUrl;
        return;
      }
      if (orderRes.payment_status === 'Paid') {
        clearCart();
        setAppliedCoupon(null);
        setHomeRedirectSeconds(5);
        notifyAction({
          title: `Order Confirmed (${orderRes.order_number})`,
          message: `Payment verified for ${formatZMW(orderRes.total_amount)}.`,
          category: 'submitted',
        });
      } else {
        notifyAction({
          title: 'Payment Prompt Sent',
          message: `Approve the ${orderRes.payment_method} prompt on your phone to confirm order ${orderRes.order_number}.`,
          category: 'submitted',
        });
      }
    } catch (err) {
      setOrderError(err.message);
      notifyAction({
        title: 'Checkout Error',
        message: err.message,
        category: 'error',
      });
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleTrackOrder = async (e, overrideQuery) => {
    if (e) e.preventDefault();
    const q = (overrideQuery !== undefined ? overrideQuery : orderTrackerInput).trim();
    if (!q) return;
    if (overrideQuery !== undefined) setOrderTrackerInput(overrideQuery);
    setTrackerError('');
    setTrackerLoading(true);
    try {
      const res = await apiRequest(`/public/orders/track/${encodeURIComponent(q)}`);
      setTrackedOrder(res);
    } catch (err) {
      setTrackedOrder(null);
      setTrackerError(
        err.message ||
          'No matching order found. Enter Order # (GWE-2026-1001), Tracking # (GWE-TRK-88201), Phone, or Email.'
      );
    } finally {
      setTrackerLoading(false);
    }
  };

  const activeHero = heroBanners[0];

  return (
    <div className="site-content gw-shop-page gwe-ebay-shop" id="content">
      {/* 1. DYNAMIC PROMOTIONAL STRIP BANNER (Managed from Admin Banner Manager) */}
      {stripBanners.map((strip) => (
        <div
          key={strip.id}
          className="gw-promo-strip-banner"
          style={{
            backgroundColor: strip.background_color || '#f30f0f',
            color: strip.text_color || '#ffffff',
          }}
        >
          <div className="container d-flex flex-wrap align-items-center justify-content-between gap-2 py-2">
            <div className="gw-promo-strip-text">
              <strong>{strip.headline}</strong>
              {strip.subtitle && <span className="ms-2 opacity-90">— {strip.subtitle}</span>}
            </div>
            <div className="d-flex align-items-center gap-2">
              <button
                type="button"
                className="gw-promo-strip-btn"
                onClick={() => {
                  handleBannerClick(strip);
                  const el = document.getElementById('catalogue');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
              >
                {strip.cta_text || 'Explore Offer'}
              </button>
            </div>
          </div>
        </div>
      ))}

      {/* 2. TOP UTILITY STRIP (Announcement + Quick Account / Track / Cart Links) */}
      <div className="gwe-ebay-utility">
        <div className="container gwe-ebay-utility-inner">
          <div className="gwe-ebay-utility-left">
            <i className="fas fa-shield-alt text-danger"></i>
            <strong>
              {storefrontSeo?.hero_announcement ||
                'ZABS Certified Industrial Weighing Solutions Across All 10 Provinces'}
            </strong>
            {storefrontSeo?.trust_bar_text && (
              <>
                <span className="gwe-ebay-utility-dot">•</span>
                <span className="d-none d-lg-inline">{storefrontSeo.trust_bar_text}</span>
              </>
            )}
          </div>
          <div className="gwe-ebay-utility-right">
            <button
              type="button"
              className="gwe-ebay-util-link"
              onClick={() => {
                setTrackerError('');
                setTrackerModalOpen(true);
              }}
            >
              <i className="fas fa-truck"></i>
              <span>Track Order</span>
            </button>
            <button
              type="button"
              className="gwe-ebay-util-link"
              onClick={() => {
                setAccountError('');
                setAccountSavedMsg('');
                setAccountModalOpen(true);
              }}
            >
              <i className="fas fa-user-circle"></i>
              <span>My Account &amp; Orders</span>
            </button>
            <button
              type="button"
              className="gwe-ebay-util-link"
              onClick={() => setCartOpen(true)}
            >
              <i className="fas fa-shopping-cart"></i>
              <span>Cart</span>
              <span className="gwe-ebay-util-cart-badge">{totalCount}</span>
              <span className="d-none d-sm-inline">({formatZMW(subtotal)})</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. SIGNATURE EBAY MARKETPLACE SEARCH BAR */}
      <div className="gwe-ebay-search-header">
        <div className="container">
          <form
            className="gwe-ebay-search-row"
            onSubmit={(e) => {
              e.preventDefault();
              const el = document.getElementById('catalogue');
              if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          >
            <div className="gwe-ebay-search-box">
              <div className="gwe-ebay-search-input-wrap">
                <IconSearch size={18} />
                <input
                  type="search"
                  className="gwe-ebay-search-input"
                  placeholder="Search scales, weighbridges, load cells, SKU..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="gwe-ebay-search-clear"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                  >
                    <IconClose size={15} />
                  </button>
                )}
              </div>
              <select
                className="gwe-ebay-search-cat"
                value={activeCategory}
                onChange={(e) => {
                  const val = e.target.value;
                  setActiveCategory(val);
                  setSearchParams(val === 'all' ? {} : { category: val });
                }}
                aria-label="Select equipment category"
              >
                <option value="all">All Categories ({products.length})</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.slug}>
                    {cat.name} ({cat.product_count})
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="gwe-ebay-search-btn" aria-label="Search equipment">
              <i className="fas fa-search d-md-none"></i>
              <span className="gwe-ebay-search-btn-text">Search</span>
            </button>
            {onOpenQuote && (
              <button
                type="button"
                className="gwe-ebay-quote-link d-none d-md-inline-flex align-items-center gap-1"
                onClick={() => onOpenQuote('Bulk / Industrial Weighing Equipment')}
              >
                <i className="fas fa-file-invoice"></i>
                <span>Bulk Quote</span>
              </button>
            )}
          </form>
        </div>
      </div>

      {/* 4. HORIZONTAL CATEGORY RIBBON */}
      <nav className="gwe-ebay-cat-ribbon" aria-label="Equipment categories">
        <div className="container gwe-ebay-cat-ribbon-inner">
          <button
            type="button"
            className={`gwe-ebay-cat-tab ${activeCategory === 'all' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveCategory('all');
              setSearchParams({});
            }}
          >
            All Equipment
            <span className="gwe-ebay-cat-tab-count">({products.length})</span>
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`gwe-ebay-cat-tab ${activeCategory === cat.slug ? 'is-active' : ''}`}
              onClick={() => {
                setActiveCategory(cat.slug);
                setSearchParams({ category: cat.slug });
              }}
            >
              {cat.name}
              <span className="gwe-ebay-cat-tab-count">({cat.product_count})</span>
            </button>
          ))}
        </div>
      </nav>

      {/* 5. COMPACT HIGH-CONTRAST PROMOTIONAL HERO BANNER */}
      {activeHero && (
        <div className="container gwe-ebay-hero-wrap">
          <div
            className="gwe-ebay-hero"
            style={{
              backgroundImage: `url(${activeHero.desktop_image})`,
              backgroundPosition: activeHero.focal_point || 'center right',
            }}
          >
            <div className="gwe-ebay-hero-overlay"></div>
            <div className="gwe-ebay-hero-content">
              <span className="gwe-ebay-hero-pill">
                <i className="fas fa-certificate"></i>
                {activeHero.campaign_name || 'ZABS Certified Online Store'}
              </span>
              <h1 className="gwe-ebay-hero-title">{activeHero.headline}</h1>
              {activeHero.subtitle && (
                <p className="gwe-ebay-hero-sub">{activeHero.subtitle}</p>
              )}
              <div className="gwe-ebay-hero-actions">
                <a
                  href="#catalogue"
                  className="gwe-ebay-btn-primary"
                  onClick={() => handleBannerClick(activeHero)}
                >
                  <span>{activeHero.cta_text || 'Shop Featured Equipment'}</span>
                  <IconArrowRight size={15} />
                </a>
                <button
                  type="button"
                  className="gwe-ebay-btn-ghost-light"
                  onClick={() => setCartOpen(true)}
                >
                  <i className="fas fa-shopping-cart"></i>
                  <span>
                    View Cart ({totalCount}) — {formatZMW(subtotal)}
                  </span>
                </button>
                <button
                  type="button"
                  className="gwe-ebay-btn-ghost-light"
                  onClick={() => {
                    setAccountError('');
                    setAccountSavedMsg('');
                    setAccountModalOpen(true);
                  }}
                >
                  <i className="fas fa-user-check"></i>
                  <span>My Account &amp; Orders</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. MAIN 2-COLUMN EBAY MARKETPLACE WORKSPACE */}
      <div className="container gwe-ebay-main" id="catalogue">
        <div className="gwe-ebay-layout">
          {/* MOBILE FILTER DRAWER BACKDROP */}
          {mobileFiltersOpen && (
            <div
              className="gwe-mobile-filter-backdrop"
              onClick={() => setMobileFiltersOpen(false)}
            />
          )}

          {/* LEFT FACETED FILTER SIDEBAR (Desktop Sidebar / Mobile Slide-Over Sheet) */}
          <aside
            className={`gwe-ebay-sidebar ${mobileFiltersOpen ? 'is-mobile-open' : ''}`}
            aria-label="Filter equipment"
          >
            <div className="gwe-mobile-filter-header">
              <strong>
                <i className="fas fa-sliders-h text-danger me-2"></i>
                Filters &amp; Order Tracker
              </strong>
              <button
                type="button"
                className="gwe-cart-close-btn"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <IconClose size={16} />
              </button>
            </div>
            {/* Categories Filter */}
            <div className="gwe-ebay-filter-card">
              <h3 className="gwe-ebay-filter-title">
                <span>Category</span>
                {activeCategory !== 'all' && (
                  <button
                    type="button"
                    className="gwe-ebay-clear-all p-0"
                    onClick={() => {
                      setActiveCategory('all');
                      setSearchParams({});
                    }}
                  >
                    Reset
                  </button>
                )}
              </h3>
              <ul className="gwe-ebay-filter-list">
                <li>
                  <button
                    type="button"
                    className={`gwe-ebay-filter-cat-btn ${
                      activeCategory === 'all' ? 'is-active' : ''
                    }`}
                    onClick={() => {
                      setActiveCategory('all');
                      setSearchParams({});
                    }}
                  >
                    <span>All Equipment</span>
                    <span className="gwe-ebay-filter-count">{products.length}</span>
                  </button>
                </li>
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      className={`gwe-ebay-filter-cat-btn ${
                        activeCategory === cat.slug ? 'is-active' : ''
                      }`}
                      onClick={() => {
                        setActiveCategory(cat.slug);
                        setSearchParams({ category: cat.slug });
                      }}
                    >
                      <span>{cat.name}</span>
                      <span className="gwe-ebay-filter-count">{cat.product_count}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Price Range Filter */}
            <div className="gwe-ebay-filter-card">
              <h3 className="gwe-ebay-filter-title">Price Range (ZMW)</h3>
              <label className="gwe-ebay-radio-label">
                <input
                  type="radio"
                  name="priceRange"
                  checked={priceRange === 'all'}
                  onChange={() => setPriceRange('all')}
                />
                <span>Any Price</span>
              </label>
              <label className="gwe-ebay-radio-label">
                <input
                  type="radio"
                  name="priceRange"
                  checked={priceRange === 'under-10000'}
                  onChange={() => setPriceRange('under-10000')}
                />
                <span>Under ZMW 10,000</span>
              </label>
              <label className="gwe-ebay-radio-label">
                <input
                  type="radio"
                  name="priceRange"
                  checked={priceRange === '10000-50000'}
                  onChange={() => setPriceRange('10000-50000')}
                />
                <span>ZMW 10,000 – 50,000</span>
              </label>
              <label className="gwe-ebay-radio-label">
                <input
                  type="radio"
                  name="priceRange"
                  checked={priceRange === '50000-200000'}
                  onChange={() => setPriceRange('50000-200000')}
                />
                <span>ZMW 50,000 – 200,000</span>
              </label>
              <label className="gwe-ebay-radio-label">
                <input
                  type="radio"
                  name="priceRange"
                  checked={priceRange === 'over-200000'}
                  onChange={() => setPriceRange('over-200000')}
                />
                <span>Over ZMW 200,000</span>
              </label>
            </div>

            {/* Availability & Deals */}
            <div className="gwe-ebay-filter-card">
              <h3 className="gwe-ebay-filter-title">Availability &amp; Deals</h3>
              <label className="gwe-ebay-check-label">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                />
                <span>In Stock Only</span>
              </label>
              <label className="gwe-ebay-check-label">
                <input
                  type="checkbox"
                  checked={onSaleOnly}
                  onChange={(e) => setOnSaleOnly(e.target.checked)}
                />
                <span>On Sale / Discounted</span>
              </label>
            </div>

            {/* Compact Live Order Tracker Widget */}
            <div className="gwe-ebay-tracker-card" id="order-tracker-widget">
              <h3 className="gwe-ebay-filter-title mb-2">
                <span>
                  <i className="fas fa-shipping-fast text-danger me-1"></i> Track Order
                </span>
              </h3>
              <p className="small text-muted mb-2" style={{ fontSize: '12px' }}>
                Enter your Tracking # or Order # to check current status.
              </p>
              <form onSubmit={(e) => handleTrackOrder(e)}>
                <input
                  type="text"
                  className="gwe-ebay-tracker-input"
                  placeholder="Enter Tracking # or Order #"
                  value={orderTrackerInput}
                  onChange={(e) => setOrderTrackerInput(e.target.value)}
                />
                <button type="submit" className="gwe-ebay-tracker-btn" disabled={trackerLoading}>
                  {trackerLoading ? 'Checking...' : 'Check Status'}
                </button>
              </form>
              {trackerError && (
                <p className="text-danger small mt-2 mb-0" style={{ fontSize: '12px' }}>
                  {trackerError}
                </p>
              )}
              {trackedOrder && (
                <div className="mt-3 pt-2 border-top" style={{ fontSize: '12.5px' }}>
                  <div className="d-flex align-items-center justify-content-between mb-2">
                    <span className="gw-badge-red">{trackedOrder.order_status}</span>
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 text-muted"
                      onClick={() => setTrackedOrder(null)}
                    >
                      Close
                    </button>
                  </div>
                  <div className="fw-bold">{trackedOrder.order_number}</div>
                  <div className="text-muted mt-1">
                    Tracking: <code>{trackedOrder.tracking_number}</code>
                  </div>
                  <div className="text-muted mt-1">
                    Destination: <strong>{trackedOrder.delivery_city}</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="gwe-mobile-filter-footer">
              <button
                type="button"
                className="gwe-ebay-btn-primary w-100 justify-content-center"
                onClick={() => setMobileFiltersOpen(false)}
              >
                Show {filteredProducts.length} Results
              </button>
            </div>
          </aside>

          {/* RIGHT MAIN RESULTS AREA */}
          <section aria-label="Equipment listings">
            {/* Results Count, Mobile Filter Trigger, Sort & Grid/List View Bar */}
            <div className="gwe-ebay-results-bar">
              <div className="gwe-ebay-results-count">
                Showing <strong>{filteredProducts.length}</strong> of{' '}
                <strong>{products.length}</strong> ZABS-certified items
                {activeCategory !== 'all' && (
                  <span>
                    {' '}
                    in{' '}
                    <strong>
                      {categories.find((c) => c.slug === activeCategory)?.name || activeCategory}
                    </strong>
                  </span>
                )}
              </div>
              <div className="gwe-ebay-results-controls">
                <button
                  type="button"
                  className="gwe-mobile-filter-trigger"
                  onClick={() => setMobileFiltersOpen(true)}
                >
                  <i className="fas fa-sliders-h"></i>
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="gwe-ebay-util-cart-badge">{activeFilterCount}</span>
                  )}
                </button>
                <select
                  className="gwe-ebay-sort-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort products"
                >
                  <option value="featured">Sort: Best Match</option>
                  <option value="price-asc">Price: Low to High (ZMW)</option>
                  <option value="price-desc">Price: High to Low (ZMW)</option>
                  <option value="savings">Biggest Savings</option>
                </select>
                <div className="gwe-ebay-view-toggle" role="group" aria-label="View mode">
                  <button
                    type="button"
                    className={`gwe-ebay-view-btn ${viewMode === 'grid' ? 'is-active' : ''}`}
                    onClick={() => setViewMode('grid')}
                    title="Grid View"
                  >
                    <i className="fas fa-th-large"></i>
                  </button>
                  <button
                    type="button"
                    className={`gwe-ebay-view-btn ${viewMode === 'list' ? 'is-active' : ''}`}
                    onClick={() => setViewMode('list')}
                    title="List View"
                  >
                    <i className="fas fa-list"></i>
                  </button>
                </div>
              </div>
            </div>

            {/* Active Filter Chips */}
            {activeFilterCount > 0 && (
              <div className="gwe-ebay-chips">
                {activeCategory !== 'all' && (
                  <span className="gwe-ebay-chip">
                    Category:{' '}
                    {categories.find((c) => c.slug === activeCategory)?.name || activeCategory}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveCategory('all');
                        setSearchParams({});
                      }}
                    >
                      ×
                    </button>
                  </span>
                )}
                {searchQuery.trim() && (
                  <span className="gwe-ebay-chip">
                    Search: "{searchQuery.trim()}"
                    <button type="button" onClick={() => setSearchQuery('')}>
                      ×
                    </button>
                  </span>
                )}
                {priceRange !== 'all' && (
                  <span className="gwe-ebay-chip">
                    Price: {priceRange}
                    <button type="button" onClick={() => setPriceRange('all')}>
                      ×
                    </button>
                  </span>
                )}
                {inStockOnly && (
                  <span className="gwe-ebay-chip">
                    In Stock Only
                    <button type="button" onClick={() => setInStockOnly(false)}>
                      ×
                    </button>
                  </span>
                )}
                {onSaleOnly && (
                  <span className="gwe-ebay-chip">
                    On Sale
                    <button type="button" onClick={() => setOnSaleOnly(false)}>
                      ×
                    </button>
                  </span>
                )}
                <button type="button" className="gwe-ebay-clear-all" onClick={resetAllFilters}>
                  Clear All
                </button>
              </div>
            )}

            {/* Product Grid or List */}
            {loading ? (
              <div className="gwe-ebay-filter-card text-center py-5">
                <h5 className="mb-1">Loading Weighing Equipment Catalogue...</h5>
                <p className="text-muted small mb-0">
                  Fetching live stock &amp; pricing from Lusaka, Kitwe, Ndola &amp; Choma warehouses.
                </p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="gwe-ebay-filter-card text-center py-5">
                <i className="fas fa-search fa-2x text-muted mb-3"></i>
                <h5>No matching weighing equipment found</h5>
                <p className="text-muted small mb-3">
                  Try adjusting your category, price range, or search keywords.
                </p>
                <button
                  type="button"
                  className="gwe-ebay-btn-primary"
                  onClick={resetAllFilters}
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className={viewMode === 'list' ? 'gwe-ebay-list' : 'gwe-ebay-grid'}>
                {filteredProducts.map((product) => {
                  const selectedVariantId = selectedVariantMap[product.id];
                  const activeVariant =
                    (product.variants || []).find(
                      (v) => String(v.id) === String(selectedVariantId)
                    ) ||
                    (product.variants && product.variants.length > 0 ? product.variants[0] : null);

                  const displayPrice = activeVariant
                    ? activeVariant.sale_price || activeVariant.price
                    : product.effective_price;
                  const regularPrice = activeVariant ? activeVariant.price : product.regular_price;
                  const hasDiscount = regularPrice > displayPrice && regularPrice > 0;
                  const savePercent = hasDiscount
                    ? Math.round(((regularPrice - displayPrice) / regularPrice) * 100)
                    : 0;

                  const stockQty = Number(
                    product.stock_quantity ?? product.available_stock ?? 0
                  );
                  const stockClass =
                    stockQty <= 0
                      ? 'is-out'
                      : product.is_low_stock
                      ? 'is-low'
                      : '';
                  const productPhotos = Array.from(
                    new Set(
                      [product.main_image, ...(Array.isArray(product.gallery) ? product.gallery : [])].filter(
                        Boolean
                      )
                    )
                  );

                  return (
                    <article
                      key={product.id}
                      className={`gwe-ebay-card ${viewMode === 'list' ? 'is-list' : ''}`}
                    >
                      <div
                        className="gwe-ebay-card-media"
                        style={{ cursor: 'pointer' }}
                        onClick={() => {
                          setQuickViewImgIdx(0);
                          setQuickViewProduct(product);
                        }}
                        title="Click to preview all product pictures"
                      >
                        <img
                          {...getResponsiveMediaProps(product.main_image)}
                          alt={product.name}
                          loading="lazy"
                          decoding="async"
                          width="400"
                          height="300"
                        />
                        <div className="gwe-ebay-badge-row">
                          {hasDiscount && (
                            <span className="gwe-ebay-sale-badge">SAVE {savePercent}%</span>
                          )}
                          <span className="gwe-ebay-cat-badge">{product.category_name}</span>
                          {productPhotos.length > 1 && (
                            <span
                              className="gwe-ebay-cat-badge"
                              style={{ background: 'rgba(17,24,39,0.75)' }}
                            >
                              <i className="fas fa-images me-1"></i>
                              {productPhotos.length}
                            </span>
                          )}
                        </div>
                        <span className={`gwe-ebay-stock-badge ${stockClass}`}>
                          {stockQty > 0
                            ? `${stockQty} in stock`
                            : 'Out of stock'}
                        </span>
                      </div>

                      <div className="gwe-ebay-card-body">
                        <div>
                          <div className="gwe-ebay-card-meta">
                            <span>SKU: {product.sku}</span>
                            <span>{product.brand_name || 'Global Weighing'}</span>
                          </div>
                          <h3 className="gwe-ebay-card-title">
                            <button
                              type="button"
                              onClick={() => {
                                setQuickViewImgIdx(0);
                                setQuickViewProduct(product);
                              }}
                            >
                              {product.name}
                            </button>
                          </h3>
                          <p className="gwe-ebay-card-desc">{product.short_description}</p>
                          <div className="gwe-ebay-spec-tags">
                            {product.capacity_label && (
                              <span className="gwe-ebay-spec-pill">
                                <i className="fas fa-weight-hanging me-1 text-danger"></i>
                                {product.capacity_label}
                              </span>
                            )}
                            <span className="gwe-ebay-spec-pill">
                              {product.certification || 'ZABS Class III'}
                            </span>
                          </div>

                          {product.variants && product.variants.length > 0 && (
                            <select
                              className="gwe-ebay-variant-select"
                              aria-label={`Select configuration for ${product.name}`}
                              value={activeVariant ? activeVariant.id : ''}
                              onChange={(e) =>
                                setSelectedVariantMap((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                            >
                              {product.variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.name} — {formatZMW(v.sale_price || v.price)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        <div className="gwe-ebay-price-block">
                          <div>
                            <span className="gwe-ebay-price-main">
                              {formatZMW(displayPrice)}
                            </span>
                            {hasDiscount && (
                              <span className="gwe-ebay-price-old">
                                Was {formatZMW(regularPrice)} (Save {formatZMW(regularPrice - displayPrice)})
                              </span>
                            )}
                            <span className="gwe-ebay-price-note">
                              Excl. 16% ZRA VAT • Nationwide Zambia Delivery
                            </span>
                          </div>

                          <div className="gwe-ebay-card-actions">
                            <button
                              type="button"
                              className="gwe-ebay-add-btn"
                              disabled={stockQty <= 0}
                              onClick={() => {
                                addToCart(product, 1, activeVariant);
                                trackSeoEvent('add_to_cart', {
                                  currency: 'ZMW',
                                  value: Number(product.effective_price || product.regular_price || 0),
                                  items: [{ item_id: product.sku, item_name: product.name, quantity: 1 }],
                                });
                              }}
                            >
                              <i className="fas fa-cart-plus"></i>
                              <span>
                                {stockQty > 0 ? 'Add to Cart' : 'Out of Stock'}
                              </span>
                            </button>
                            <button
                              type="button"
                              className="gwe-ebay-icon-btn"
                              onClick={() => {
                                setQuickViewImgIdx(0);
                                setQuickViewProduct(product);
                              }}
                              title="Quick View Pictures & Specifications"
                            >
                              <i className="fas fa-eye"></i>
                            </button>
                            <button
                              type="button"
                              className="gwe-ebay-icon-btn"
                              onClick={() =>
                                downloadProductDatasheet({
                                  id: product.slug,
                                  title: product.name,
                                  modelCode: product.sku,
                                  categoryLabel: product.category_name,
                                  capacity: product.capacity_label,
                                  certification: product.certification,
                                  image: product.main_image,
                                  shortDesc: product.short_description,
                                  description: product.full_description,
                                  technicalSpecs: product.specs,
                                  features: product.tags,
                                  applications: [
                                    product.category_name,
                                    'Zambia Industrial & Trade',
                                  ],
                                })
                              }
                              title="Download PDF Datasheet"
                            >
                              <i className="fas fa-file-download"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* DYNAMIC CATEGORY / SECONDARY PROMOTIONAL BANNER */}
            {categoryBanners.map((cban) => (
              <div
                key={cban.id}
                className="gwe-ebay-hero mt-4"
                style={{
                  backgroundImage: `url(${cban.desktop_image})`,
                  minHeight: '200px',
                }}
              >
                <div className="gwe-ebay-hero-overlay"></div>
                <div className="gwe-ebay-hero-content">
                  <span className="gwe-ebay-hero-pill">{cban.campaign_name}</span>
                  <h3 className="gwe-ebay-hero-title" style={{ fontSize: '24px' }}>
                    {cban.headline}
                  </h3>
                  <p className="gwe-ebay-hero-sub">{cban.subtitle}</p>
                  <Link
                    to={cban.destination_url || '/services'}
                    className="gwe-ebay-btn-primary"
                    onClick={() => handleBannerClick(cban)}
                  >
                    <span>{cban.cta_text || 'Learn More'}</span>
                    <IconArrowRight size={15} />
                  </Link>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>

      {/* 7. CLEAN 4-COLUMN TRUST & PAYMENT STRIP */}
      <div className="gwe-ebay-trust-strip">
        <div className="container">
          <div className="gwe-ebay-trust-grid">
            <div className="gwe-ebay-trust-item">
              <div className="gwe-ebay-trust-icon">
                <i className="fas fa-certificate"></i>
              </div>
              <div>
                <strong>ZABS &amp; OIML Class III</strong>
                <span>Traceable Calibration Certificate Included</span>
              </div>
            </div>
            <div className="gwe-ebay-trust-item">
              <div className="gwe-ebay-trust-icon">
                <i className="fas fa-mobile-alt"></i>
              </div>
              <div>
                <strong>Local Zambian Payments</strong>
                <span>MTN MoMo • Airtel Money • Visa • RTGS</span>
              </div>
            </div>
            <div className="gwe-ebay-trust-item">
              <div className="gwe-ebay-trust-icon">
                <i className="fas fa-truck-loading"></i>
              </div>
              <div>
                <strong>4 Nationwide Warehouses</strong>
                <span>Dispatch from Lusaka, Kitwe, Ndola &amp; Choma</span>
              </div>
            </div>
            <div className="gwe-ebay-trust-item">
              <div className="gwe-ebay-trust-icon">
                <i className="fas fa-headset"></i>
              </div>
              <div>
                <strong>Technical Support &amp; Warranty</strong>
                <span>Installation, Service &amp; Calibration Support</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LIVE ORDER & CALIBRATION DISPATCH TRACKER MODAL */}
      {trackerModalOpen && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTrackerModalOpen(false);
          }}
        >
          <div className="gw-modal-card gw-checkout-modal-card" style={{ maxWidth: 680 }}>
            <button
              type="button"
              className="gw-modal-close"
              aria-label="Close order tracker"
              onClick={() => setTrackerModalOpen(false)}
            >
              <IconClose size={18} />
            </button>
            <div className="gw-modal-header">
              <span className="gw-modal-badge">
                <i className="fas fa-shipping-fast me-1"></i> Order Status Tracker
              </span>
              <h3>Check Your Order Status</h3>
              <p className="mb-2">
                Enter your <strong>Tracking Number</strong> or <strong>Order Number</strong> to view your current order status.
              </p>
            </div>

            <form onSubmit={(e) => handleTrackOrder(e)} className="d-flex gap-2 mb-3">
              <input
                type="text"
                className="gw-input"
                placeholder="Enter Tracking # or Order #..."
                value={orderTrackerInput}
                onChange={(e) => setOrderTrackerInput(e.target.value)}
                required
              />
              <button
                type="submit"
                className="gwe-ebay-btn-primary"
                disabled={trackerLoading}
              >
                <span>{trackerLoading ? 'Checking...' : 'Check Status'}</span>
              </button>
            </form>

            {trackerError && <div className="alert alert-danger py-2 small">{trackerError}</div>}

            {trackedOrder && (
              <div className="p-3 border rounded mt-3">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 pb-2 mb-3 border-bottom">
                  <div>
                    <span className="text-muted small d-block">Current Status</span>
                    <span className="gw-badge-red fs-6">{trackedOrder.order_status}</span>
                  </div>
                  <div className="text-end">
                    <span className="text-muted small d-block">Order Number</span>
                    <strong>{trackedOrder.order_number}</strong>
                  </div>
                </div>

                <div className="row g-2 small">
                  <div className="col-sm-6">
                    <div className="text-muted">Tracking Number</div>
                    <code>{trackedOrder.tracking_number || 'Pending Assignment'}</code>
                  </div>
                  <div className="col-sm-6">
                    <div className="text-muted">Destination</div>
                    <strong>{trackedOrder.delivery_city}</strong>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* QUICK VIEW MODAL */}
      {quickViewProduct && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickViewProduct(null);
          }}
        >
          <div className="gwe-ebay-qv-modal">
            <button
              type="button"
              className="gw-modal-close"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Close quick view"
            >
              <IconClose size={18} />
            </button>
            <div className="row g-4 align-items-center">
              <div className="col-md-5">
                {(() => {
                  const qvPhotos = Array.from(
                    new Set(
                      [
                        quickViewProduct.main_image,
                        ...(Array.isArray(quickViewProduct.gallery)
                          ? quickViewProduct.gallery
                          : []),
                      ].filter(Boolean)
                    )
                  );
                  const safeIdx =
                    quickViewImgIdx < qvPhotos.length ? quickViewImgIdx : 0;
                  const activePhoto = qvPhotos[safeIdx] || quickViewProduct.main_image;
                  return (
                    <div>
                      <div
                        className="position-relative"
                        style={{
                          background: '#f7f8fa',
                          borderRadius: '12px',
                          padding: '18px',
                          textAlign: 'center',
                        }}
                      >
                        <img
                          src={activePhoto}
                          alt={`${quickViewProduct.name} — View ${safeIdx + 1}`}
                          style={{ maxHeight: '260px', width: '100%', objectFit: 'contain' }}
                        />
                        {qvPhotos.length > 1 && (
                          <>
                            <button
                              type="button"
                              aria-label="Previous picture"
                              onClick={() =>
                                setQuickViewImgIdx(
                                  (safeIdx - 1 + qvPhotos.length) % qvPhotos.length
                                )
                              }
                              style={{
                                position: 'absolute',
                                left: 8,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                border: '1px solid #d1d5db',
                                background: 'rgba(255,255,255,0.9)',
                                color: '#111827',
                                fontWeight: 800,
                                cursor: 'pointer',
                              }}
                            >
                              ‹
                            </button>
                            <button
                              type="button"
                              aria-label="Next picture"
                              onClick={() =>
                                setQuickViewImgIdx((safeIdx + 1) % qvPhotos.length)
                              }
                              style={{
                                position: 'absolute',
                                right: 8,
                                top: '50%',
                                transform: 'translateY(-50%)',
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                border: '1px solid #d1d5db',
                                background: 'rgba(255,255,255,0.9)',
                                color: '#111827',
                                fontWeight: 800,
                                cursor: 'pointer',
                              }}
                            >
                              ›
                            </button>
                          </>
                        )}
                      </div>
                      {qvPhotos.length > 1 && (
                        <div className="d-flex flex-wrap gap-2 mt-2 justify-content-center">
                          {qvPhotos.map((imgUrl, idx) => (
                            <button
                              key={`${imgUrl}-${idx}`}
                              type="button"
                              onClick={() => setQuickViewImgIdx(idx)}
                              style={{
                                width: 54,
                                height: 54,
                                padding: 3,
                                borderRadius: 8,
                                border:
                                  idx === safeIdx
                                    ? '2px solid #f30f0f'
                                    : '1px solid #d1d5db',
                                background: '#ffffff',
                                cursor: 'pointer',
                              }}
                            >
                              <img
                                src={imgUrl}
                                alt={`Thumb ${idx + 1}`}
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  objectFit: 'contain',
                                }}
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
              <div className="col-md-7">
                <div className="small text-muted fw-semibold mb-1">
                  {quickViewProduct.category_name} • SKU: {quickViewProduct.sku}
                </div>
                <h4 className="fw-bold mb-2">{quickViewProduct.name}</h4>
                <div className="d-flex align-items-baseline gap-2 mb-2">
                  <span className="gwe-ebay-price-main">
                    {formatZMW(quickViewProduct.effective_price)}
                  </span>
                  {quickViewProduct.regular_price > quickViewProduct.effective_price && (
                    <span className="gwe-ebay-price-old">
                      {formatZMW(quickViewProduct.regular_price)}
                    </span>
                  )}
                </div>
                <p className="small text-muted mb-3">
                  {quickViewProduct.full_description || quickViewProduct.short_description}
                </p>
                <div className="gwe-ebay-spec-tags mb-3">
                  {quickViewProduct.capacity_label && (
                    <span className="gwe-ebay-spec-pill">
                      Capacity: {quickViewProduct.capacity_label}
                    </span>
                  )}
                  <span className="gwe-ebay-spec-pill">
                    {quickViewProduct.certification || 'ZABS Certified'}
                  </span>
                  <span className="gwe-ebay-spec-pill">
                    Stock: {quickViewProduct.stock_quantity ?? quickViewProduct.available_stock ?? 0} units
                  </span>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="gwe-ebay-btn-primary"
                    disabled={Number(quickViewProduct.stock_quantity ?? quickViewProduct.available_stock ?? 0) <= 0}
                    onClick={() => {
                      const selId = selectedVariantMap[quickViewProduct.id];
                      const activeVar =
                        (quickViewProduct.variants || []).find(
                          (v) => String(v.id) === String(selId)
                        ) ||
                        (quickViewProduct.variants && quickViewProduct.variants.length > 0
                          ? quickViewProduct.variants[0]
                          : null);
                      addToCart(quickViewProduct, 1, activeVar);
                      setQuickViewProduct(null);
                      setCartOpen(true);
                    }}
                  >
                    <i className="fas fa-cart-plus"></i>
                    <span>Add to Cart</span>
                  </button>
                  <Link
                    to={`/products/${quickViewProduct.slug}`}
                    className="gwe-ebay-quote-link d-inline-flex align-items-center text-decoration-none"
                    onClick={() => setQuickViewProduct(null)}
                  >
                    Full Product Page
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. MODERN SLIDE-OVER SHOPPING CART DRAWER */}
      {cartOpen && (
        <div
          className="gwe-cart-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <aside className="gwe-cart-sheet" role="dialog" aria-modal="true" aria-label="Equipment Cart">
            {/* Drawer Header */}
            <div className="gwe-cart-header">
              <div className="gwe-cart-header-left">
                <div className="gwe-cart-header-icon">
                  <i className="fas fa-shopping-bag"></i>
                </div>
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <h4 className="gwe-cart-title">Your Equipment Cart</h4>
                    <span className="gwe-cart-count-pill">
                      {totalCount} {totalCount === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <span className="gwe-cart-subtitle">
                    ZABS-certified equipment • Prices in ZMW
                  </span>
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
                {cartItems.length > 0 && (
                  <button
                    type="button"
                    className="gwe-cart-clear-btn"
                    onClick={async () => {
                      const ok = await confirmAction({
                        title: 'Clear Equipment Cart',
                        message: `Remove all ${totalCount} item(s) from your equipment cart?`,
                        confirmText: 'Clear Cart',
                        variant: 'danger',
                        badge: 'Equipment Cart',
                      });
                      if (!ok) return;
                      clearCart();
                      setAppliedCoupon(null);
                      notifyAction({
                        title: 'Cart Cleared',
                        message: 'All items removed from your equipment cart.',
                        category: 'deleted',
                      });
                    }}
                    title="Empty cart"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  className="gwe-cart-close-btn"
                  onClick={() => setCartOpen(false)}
                  aria-label="Close cart"
                >
                  <IconClose size={17} />
                </button>
              </div>
            </div>

            {/* Free Delivery Progress Bar */}
            {cartItems.length > 0 && (() => {
              const threshold = selectedZone?.free_shipping_threshold_zmw || 50000;
              const unlocked = shippingFee === 0 || subtotal >= threshold;
              const remaining = Math.max(0, threshold - subtotal);
              const pct = Math.min(100, Math.round((subtotal / threshold) * 100));
              return (
                <div className={`gwe-cart-shipping-bar ${unlocked ? 'is-unlocked' : ''}`}>
                  <div className="gwe-cart-shipping-text">
                    <i className={`fas ${unlocked ? 'fa-check-circle' : 'fa-truck'}`}></i>
                    {unlocked ? (
                      <span>
                        <strong>FREE Technical Delivery</strong> unlocked for {checkoutForm.delivery_city}!
                      </span>
                    ) : (
                      <span>
                        Add <strong>{formatZMW(remaining)}</strong> more for{' '}
                        <strong>FREE Delivery</strong>
                      </span>
                    )}
                  </div>
                  <div className="gwe-cart-progress-track">
                    <div
                      className="gwe-cart-progress-fill"
                      style={{ width: `${unlocked ? 100 : pct}%` }}
                    ></div>
                  </div>
                </div>
              );
            })()}

            {/* Drawer Scrollable Body */}
            <div className="gwe-cart-body">
              {cartItems.length === 0 ? (
                <div className="gwe-cart-empty">
                  <div className="gwe-cart-empty-icon">
                    <i className="fas fa-shopping-bag"></i>
                  </div>
                  <h5>Your equipment cart is empty</h5>
                  <p>
                    Browse ZABS-certified platform scales, retail POS scales, load cells, and
                    industrial weighbridges to get started.
                  </p>
                  <button
                    type="button"
                    className="gwe-ebay-btn-primary"
                    onClick={() => setCartOpen(false)}
                  >
                    <span>Browse Equipment</span>
                    <IconArrowRight size={15} />
                  </button>
                </div>
              ) : (
                <>
                  <div className="gwe-cart-items">
                    {cartItems.map((item) => (
                      <div className="gwe-cart-item-card" key={item.key}>
                        <div className="gwe-cart-item-thumb">
                          <img src={item.image} alt={item.product_name} />
                        </div>
                        <div className="gwe-cart-item-details">
                          <div className="gwe-cart-item-top">
                            <h6 className="gwe-cart-item-name">{item.product_name}</h6>
                            <button
                              type="button"
                              className="gwe-cart-item-trash"
                              onClick={async () => {
                                const ok = await confirmAction({
                                  title: 'Remove Item from Cart',
                                  message: `Remove "${item.product_name}" from your equipment cart?`,
                                  confirmText: 'Remove Item',
                                  variant: 'danger',
                                  badge: 'Equipment Cart',
                                });
                                if (!ok) return;
                                removeFromCart(item.key);
                              }}
                              title="Remove item"
                              aria-label={`Remove ${item.product_name}`}
                            >
                              <i className="fas fa-trash-alt"></i>
                            </button>
                          </div>

                          <div className="gwe-cart-item-meta">
                            <span>SKU: {item.sku}</span>
                            {item.variant_name && (
                              <span className="gwe-cart-variant-pill">{item.variant_name}</span>
                            )}
                          </div>

                          <div className="gwe-cart-item-unit">
                            {formatZMW(item.unit_price)} each
                          </div>

                          <div className="gwe-cart-item-bottom">
                            <div className="gwe-cart-stepper">
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.key, item.quantity - 1)}
                                aria-label="Decrease quantity"
                              >
                                −
                              </button>
                              <span>{item.quantity}</span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.key, item.quantity + 1)}
                                aria-label="Increase quantity"
                              >
                                +
                              </button>
                            </div>
                            <strong className="gwe-cart-item-total">
                              {formatZMW(item.unit_price * item.quantity)}
                            </strong>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Promo / Coupon Section */}
                  <div className="gwe-cart-promo-card">
                    <div className="gwe-cart-promo-head">
                      <span>
                        <i className="fas fa-tag text-danger me-1"></i>
                        Promo / Coupon Code
                      </span>
                    </div>
                    <div className="gwe-cart-promo-input-row">
                      <input
                        type="text"
                        placeholder="Enter promo code..."
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      />
                      <button type="button" onClick={() => handleApplyCoupon()}>
                        Apply
                      </button>
                    </div>
                    {couponError && (
                      <div className="gwe-cart-promo-msg is-error">
                        <i className="fas fa-exclamation-circle"></i> {couponError}
                      </div>
                    )}
                    {appliedCoupon && (
                      <div className="gwe-cart-promo-msg is-success">
                        <span>
                          <i className="fas fa-check-circle me-1"></i>
                          <strong>{appliedCoupon.code}</strong> applied (−
                          {formatZMW(appliedCoupon.discount_amount)})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponInput('');
                          }}
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Sticky Checkout Summary Footer */}
            {cartItems.length > 0 && (
              <div className="gwe-cart-footer">
                <div className="gwe-cart-summary">
                  <div className="gwe-cart-summary-row">
                    <span>Subtotal ({totalCount} items)</span>
                    <strong>{formatZMW(subtotal)}</strong>
                  </div>
                  {discountAmount > 0 && (
                    <div className="gwe-cart-summary-row is-discount">
                      <span>Coupon ({appliedCoupon?.code})</span>
                      <strong>−{formatZMW(discountAmount)}</strong>
                    </div>
                  )}
                  <div className="gwe-cart-summary-row">
                    <span>{taxDisplayLabel}</span>
                    <span>{formatZMW(vatAmount)}</span>
                  </div>
                  <div className="gwe-cart-summary-row">
                    <span>Delivery ({checkoutForm.delivery_city})</span>
                    {shippingFee === 0 ? (
                      <span className="gwe-cart-free-tag">FREE</span>
                    ) : (
                      <span>{formatZMW(shippingFee)}</span>
                    )}
                  </div>
                  <div className="gwe-cart-summary-total">
                    <div>
                      <span>Total Payable</span>
                      <small>Incl. 16% ZRA VAT</small>
                    </div>
                    <strong>{formatZMW(grandTotal)}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  className="gwe-cart-checkout-btn"
                  onClick={() => {
                    setCartOpen(false);
                    setCreatedOrder(null);
                    setCheckoutOpen(true);
                  }}
                >
                  <i className="fas fa-lock"></i>
                  <span>Proceed to Secure Checkout</span>
                  <IconArrowRight size={15} />
                </button>

                <div className="gwe-cart-footer-bottom">
                  <button
                    type="button"
                    className="gwe-cart-continue-link"
                    onClick={() => setCartOpen(false)}
                  >
                    Continue Shopping
                  </button>
                  <span className="gwe-cart-trust-note">
                    MTN MoMo • Airtel • Visa • RTGS
                  </span>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* 7. CHECKOUT & ZAMBIAN PAYMENT GATEWAY MODAL */}
      {checkoutOpen && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              if (!createdOrder && cartItems.length > 0 && checkoutForm.customer_email) {
                apiRequest('/public/abandoned-carts', {
                  method: 'POST',
                  body: JSON.stringify({
                    customer_email: checkoutForm.customer_email,
                    customer_name: checkoutForm.customer_name || 'Guest Shopper',
                    cart_value: subtotal,
                    items_count: totalCount,
                    items: cartItems.map((i) => ({
                      product_id: i.product_id,
                      product_name: i.product_name,
                      quantity: i.quantity,
                      unit_price: i.unit_price,
                    })),
                  }),
                }).catch(() => {});
              }
              setCheckoutOpen(false);
            }
          }}
        >
          <div className="gw-modal-card gw-checkout-modal-card">
            <button
              type="button"
              className="gw-modal-close"
              onClick={() => setCheckoutOpen(false)}
            >
              <IconClose size={18} />
            </button>

            {createdOrder ? (
              <div className="gw-quote-success py-3">
                {createdOrder.payment_status === 'Paid' ? (
                  <>
                    <div className="gw-quote-success-icon">
                      <i className="fas fa-check-circle"></i>
                    </div>
                    <h3>Payment Complete &amp; Order Confirmed: {createdOrder.order_number}</h3>
                    <p className="mt-2">
                      Thank you, <strong>{createdOrder.customer_name}</strong>! Your payment has been verified and your order is now confirmed for dispatch.
                    </p>
                  </>
                ) : createdOrder.payment_status === 'Failed' ? (
                  <>
                    <div className="gw-quote-success-icon text-danger" style={{ background: 'rgba(220,53,69,0.12)' }}>
                      <i className="fas fa-exclamation-triangle text-danger"></i>
                    </div>
                    <h3 className="text-danger">
                      {lipilaFailureCode === 'INSUFFICIENT_FUNDS'
                        ? 'Insufficient Mobile Money Balance'
                        : lipilaFailureCode === 'CANCELLED'
                          ? 'Payment Cancelled'
                          : lipilaFailureCode === 'TIMEOUT'
                            ? 'Payment Prompt Timed Out'
                            : 'Payment Not Completed'}
                    </h3>
                    <p className="mt-2">
                      Order reference <code>{createdOrder.order_number}</code> could not be confirmed because the payment was not completed.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="gw-quote-success-icon" style={{ background: 'rgba(245,158,11,0.14)', color: '#f59e0b' }}>
                      <i className={lipilaTimedOut ? 'fas fa-clock' : 'fas fa-mobile-alt fa-beat'}></i>
                    </div>
                    <h3>{lipilaTimedOut ? 'Payment Prompt Timed Out' : 'Awaiting Payment Confirmation'}</h3>
                    <p className="mt-2">
                      {lipilaTimedOut ? (
                        <>
                          We did not receive your Mobile Money PIN confirmation in time for{' '}
                          <strong>{formatZMW(createdOrder.total_amount)}</strong>. If you approved it late, click{' '}
                          <strong>Check Payment Status</strong> below.
                        </>
                      ) : (
                        <>
                          A payment prompt for <strong>{formatZMW(createdOrder.total_amount)}</strong> has been sent to your phone.
                          Please enter your Mobile Money PIN to confirm — your tracking number will be issued automatically once payment succeeds.
                        </>
                      )}
                    </p>
                  </>
                )}

                <div className="gw-order-receipt-box text-start my-3 p-3">
                  <div className="row g-2 small">
                    <div className="col-sm-6">
                      <strong>Order Reference:</strong> {createdOrder.order_number}
                    </div>
                    {createdOrder.payment_status === 'Paid' ? (
                      <div className="col-sm-6">
                        <strong>Tracking Number:</strong>{' '}
                        <span className="fw-bold text-success">{createdOrder.tracking_number}</span>
                      </div>
                    ) : (
                      <div className="col-sm-6">
                        <strong>Tracking Number:</strong>{' '}
                        <span className="text-muted">Issued after payment confirmation</span>
                      </div>
                    )}
                    <div className="col-sm-6">
                      <strong>Payment Method:</strong> {createdOrder.payment_method}
                    </div>
                    <div className="col-sm-6">
                      <strong>Payment Status:</strong>{' '}
                      <span
                        className={`fw-bold ${
                          createdOrder.payment_status === 'Paid'
                            ? 'text-success'
                            : createdOrder.payment_status === 'Failed'
                              ? 'text-danger'
                              : 'text-warning'
                        }`}
                      >
                        {createdOrder.payment_status}
                      </span>
                    </div>
                    <div className="col-sm-6">
                      <strong>Payment Reference:</strong>{' '}
                      <code>{createdOrder.payment_reference}</code>
                    </div>
                    <div className="col-sm-6">
                      <strong>Total Payable:</strong> {formatZMW(createdOrder.total_amount)}
                    </div>
                  </div>
                </div>

                {/* Lipila Payment Status & Real-Time Listener */}
                {createdOrder.lipila && createdOrder.payment_status !== 'Paid' && (
                  <div className="gw-checkout-summary-box text-start my-3">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <strong>
                        <i className="fas fa-shield-alt text-danger me-2"></i>
                        Lipila Secure Checkout ({createdOrder.lipila.paymentType || createdOrder.payment_method})
                      </strong>
                      <span className="gw-badge-dark">
                        {createdOrder.payment_status === 'Pending' && !lipilaTimedOut
                          ? `LISTENING (${lipilaWaitSeconds}s)`
                          : 'SECURED BY LIPILA'}
                      </span>
                    </div>
                    {createdOrder.payment_status === 'Pending' && !lipilaTimedOut && (
                      <p className="small mb-2 text-info">
                        <i className="fas fa-spinner fa-spin me-2"></i>
                        Listening in real time for your Mobile Money confirmation...
                      </p>
                    )}
                    {lipilaStatusMsg && (
                      <div
                        className={`alert ${
                          createdOrder.payment_status === 'Failed' || lipilaTimedOut ? 'alert-danger' : 'alert-info'
                        } py-2 px-3 small mb-2`}
                      >
                        {lipilaStatusMsg}
                      </div>
                    )}
                    {createdOrder.payment_status === 'Pending' && createdOrder.lipila.ussdFallback && (
                      <p className="small mb-2">
                        <strong>Offline USSD Fallback (MTN / Airtel / Zamtel):</strong> Dial{' '}
                        <code>{createdOrder.lipila.ussdFallback}</code>
                      </p>
                    )}
                    <div className="d-flex flex-wrap gap-2 mt-2">
                      {createdOrder.lipila.cardRedirectionUrl && createdOrder.payment_status === 'Pending' && (
                        <a
                          href={createdOrder.lipila.cardRedirectionUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="theme-btn border-0"
                        >
                          <span>Proceed to Secure Card Checkout</span>
                          <IconArrowRight size={15} />
                        </a>
                      )}
                      {createdOrder.lipila.mode === 'sandbox_simulator' &&
                        createdOrder.payment_status === 'Pending' && (
                          <button
                            type="button"
                            className="gwe-ebay-btn-primary"
                            disabled={lipilaPolling}
                            onClick={() => handleSandboxCompletePayment(createdOrder.payment_reference)}
                          >
                            <i className="fas fa-check-circle me-1"></i>
                            <span>Confirm Test Payment</span>
                          </button>
                        )}
                      {createdOrder.payment_status === 'Pending' && (
                        <button
                          type="button"
                          className="gw-btn-outline"
                          disabled={lipilaPolling}
                          onClick={() => handleCheckLipilaStatus(createdOrder.payment_reference)}
                        >
                          <i className="fas fa-sync-alt me-2"></i>
                          {lipilaPolling ? 'Checking Status...' : 'Check Payment Status'}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {createdOrder.payment_status === 'Paid' ? (
                  <>
                    {homeRedirectSeconds !== null && (
                      <div className="alert alert-success py-2 px-3 small mb-3">
                        <i className="fas fa-home me-2"></i>
                        Payment confirmed! Returning to homepage in <strong>{homeRedirectSeconds}s</strong>...
                      </div>
                    )}
                    <div className="d-flex flex-wrap justify-content-center gap-3 mt-4">
                      <a
                        href={`/api/v1/public/orders/${encodeURIComponent(createdOrder.order_number)}/receipt.pdf?ref=${encodeURIComponent(createdOrder.payment_reference || '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="theme-btn border-0"
                        onClick={() => setHomeRedirectSeconds(null)}
                      >
                        <i className="fas fa-file-pdf me-2"></i>
                        <span>Download Official PDF Receipt</span>
                      </a>
                      <button
                        type="button"
                        className="gw-btn-outline"
                        onClick={() => {
                          setHomeRedirectSeconds(null);
                          setCheckoutOpen(false);
                          navigate('/');
                        }}
                      >
                        <span>Return to Homepage Now</span>
                        <IconArrowRight size={15} />
                      </button>
                      <button
                        type="button"
                        className="gw-btn-outline"
                        onClick={() => {
                          setHomeRedirectSeconds(null);
                          setOrderTrackerInput(createdOrder.order_number);
                          setCheckoutOpen(false);
                        }}
                      >
                        Track My Order ({createdOrder.order_number})
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="d-flex flex-wrap justify-content-center gap-3 mt-4">
                    <button
                      type="button"
                      className="theme-btn border-0"
                      onClick={() => {
                        setCreatedOrder(null);
                        setLipilaFailureCode(null);
                        setLipilaStatusMsg('');
                        setLipilaTimedOut(false);
                        setLipilaWaitSeconds(120);
                      }}
                    >
                      <span>Try Again / Change Payment Method</span>
                      <IconArrowRight size={15} />
                    </button>
                    <button
                      type="button"
                      className="gw-btn-outline"
                      onClick={() => setCheckoutOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="gw-modal-header">
                  <span className="gw-modal-badge">
                    <i className="fas fa-lock me-2"></i>
                    Verified Zambian Checkout &amp; Stock Reservation
                  </span>
                  <h3 className="mt-2">Complete Your Weighing Equipment Order</h3>
                </div>

                {orderError && (
                  <div className="alert alert-danger py-2 small">{orderError}</div>
                )}

                <form onSubmit={handlePlaceOrder}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="gw-label">Full Name / Contact Person *</label>
                      <input
                        type="text"
                        required
                        autoComplete="name"
                        className="gw-input"
                        placeholder="Enter full name"
                        value={checkoutForm.customer_name}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, customer_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="gw-label">Company / Organization</label>
                      <input
                        type="text"
                        autoComplete="organization"
                        className="gw-input"
                        placeholder="Company or organization name (optional)"
                        value={checkoutForm.customer_company}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, customer_company: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="gw-label">Email Address *</label>
                      <input
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        required
                        className="gw-input"
                        placeholder="procurement@company.co.zm"
                        value={checkoutForm.customer_email}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, customer_email: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="gw-label">Mobile / MoMo Number *</label>
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        required
                        className="gw-input"
                        placeholder="+260 97..."
                        value={checkoutForm.customer_phone}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, customer_phone: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="gw-label">ZRA TPIN (For Tax Invoice)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        className="gw-input"
                        placeholder="10-Digit ZRA TPIN"
                        value={checkoutForm.tpin}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, tpin: e.target.value })
                        }
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="gw-label">Delivery City / Hub *</label>
                      <select
                        className="gw-input"
                        value={checkoutForm.delivery_city}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, delivery_city: e.target.value })
                        }
                      >
                        <option value="Lusaka">Lusaka (Northmead Hub)</option>
                        <option value="Kitwe">Kitwe (Copperbelt Hub)</option>
                        <option value="Ndola">Ndola (Skyways Hub)</option>
                        <option value="Choma">Choma (Southern Hub)</option>
                        <option value="Solwezi">Solwezi (North-Western)</option>
                        <option value="Livingstone">Livingstone</option>
                      </select>
                    </div>
                    <div className="col-md-8">
                      <label className="gw-label">Site / Street Delivery Address *</label>
                      <input
                        type="text"
                        required
                        className="gw-input"
                        placeholder="Plot Number, Industrial Road, Area..."
                        value={checkoutForm.delivery_address}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, delivery_address: e.target.value })
                        }
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="gw-label">Delivery / Pickup Method *</label>
                      <select
                        className="gw-input"
                        value={checkoutForm.shipping_method}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, shipping_method: e.target.value })
                        }
                      >
                        <option value="Same/Next-Day Technical Delivery">
                          GWE Technical Fleet Delivery &amp; Setup
                        </option>
                        <option value="Branch Showroom Pickup (Free)">
                          Free Branch Pickup (Lusaka / Kitwe / Ndola / Choma)
                        </option>
                      </select>
                    </div>

                    <div className="col-md-6">
                      <label className="gw-label">Payment Method (Powered by Lipila Zambia) *</label>
                      <select
                        className="gw-input"
                        value={checkoutForm.payment_method}
                        onChange={(e) =>
                          setCheckoutForm({ ...checkoutForm, payment_method: e.target.value })
                        }
                      >
                        <option value="MTN Mobile Money">MTN Mobile Money (Lipila Instant Prompt)</option>
                        <option value="Airtel Money">Airtel Money Zambia (Lipila Instant Prompt)</option>
                        <option value="Zamtel Kwacha">Zamtel Kwacha (Lipila Instant Prompt)</option>
                        <option value="Visa / Mastercard / Amex (Lipila Card)">
                          Visa / Mastercard / Amex (Lipila Secure Card Checkout)
                        </option>
                        <option value="Bank Transfer (RTGS)">
                          Corporate Bank Transfer (Stanbic Zambia RTGS)
                        </option>
                        <option value="Cash on Delivery">
                          Cash on Delivery / Official Purchase Order
                        </option>
                      </select>
                    </div>

                    <div className="col-12">
                      <div className="gw-checkout-totals-summary p-3">
                        <div className="d-flex justify-content-between small mb-1">
                          <span>Items Subtotal ({totalCount} units):</span>
                          <strong>{formatZMW(subtotal)}</strong>
                        </div>
                        {discountAmount > 0 && (
                          <div className="d-flex justify-content-between small text-success mb-1">
                            <span>Promotional Discount ({appliedCoupon?.code}):</span>
                            <strong>−{formatZMW(discountAmount)}</strong>
                          </div>
                        )}
                        <div className="d-flex justify-content-between small mb-1">
                          <span>{taxDisplayLabel}:</span>
                          <span>{formatZMW(vatAmount)}</span>
                        </div>
                        <div className="d-flex justify-content-between small mb-2">
                          <span>Shipping &amp; Handling:</span>
                          <span>{shippingFee === 0 ? 'FREE' : formatZMW(shippingFee)}</span>
                        </div>
                        <div className="d-flex justify-content-between pt-2 border-top">
                          <strong>Total Amount Payable:</strong>
                          <strong className="text-danger fs-5">{formatZMW(grandTotal)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="col-12 d-flex justify-content-end gap-2 mt-3">
                      <button
                        type="button"
                        className="gw-btn-outline"
                        onClick={() => setCheckoutOpen(false)}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="theme-btn border-0"
                        disabled={submittingOrder}
                      >
                        <span>
                          {submittingOrder
                            ? 'Verifying & Reserving Stock...'
                            : `Confirm & Pay ${formatZMW(grandTotal)}`}
                        </span>
                        <IconArrowRight size={16} />
                      </button>
                    </div>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* 8. CUSTOMER ACCOUNT & ORDER HISTORY MODAL (Public Self-Service) */}
      {accountModalOpen && (
        <div
          className="gw-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccountModalOpen(false);
          }}
        >
          <div className="gw-modal-card gw-checkout-modal-card">
            <button
              type="button"
              className="gw-modal-close"
              aria-label="Close customer account modal"
              onClick={() => setAccountModalOpen(false)}
            >
              <IconClose size={20} />
            </button>
            <div className="gw-modal-header">
              <span className="gw-modal-badge">Customer Self-Service Portal</span>
              <h3>Manage Your Orders &amp; Customer Profile</h3>
              <p className="mb-3">
                <strong>No account required to shop</strong> — check out as a guest anytime, or enter the email you used at checkout to view your orders.
              </p>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className={`gwe-ebay-quote-link ${accountTab === 'lookup' ? 'bg-danger text-white border-danger' : ''}`}
                  style={{ height: 36, padding: '0 16px', fontSize: 13 }}
                  onClick={() => {
                    setAccountTab('lookup');
                    setAccountError('');
                  }}
                >
                  Find My Orders
                </button>
                <button
                  type="button"
                  className={`gwe-ebay-quote-link ${accountTab === 'register' ? 'bg-danger text-white border-danger' : ''}`}
                  style={{ height: 36, padding: '0 16px', fontSize: 13 }}
                  onClick={() => {
                    setAccountTab('register');
                    setAccountError('');
                  }}
                >
                  Create Profile (Optional)
                </button>
              </div>
            </div>

            {accountTab === 'lookup' && (
              <form onSubmit={handleLoadCustomerAccount} className="row g-2 mb-4">
                <div className="col-md-5">
                  <input
                    type="email"
                    className="gw-input"
                    placeholder="Email used at checkout..."
                    value={accountEmailInput}
                    onChange={(e) => setAccountEmailInput(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-4">
                  <input
                    type="text"
                    className="gw-input"
                    placeholder="Order Ref or Phone (verification)"
                    value={accountVerifyInput}
                    onChange={(e) => setAccountVerifyInput(e.target.value)}
                    required
                  />
                </div>
                <div className="col-md-3">
                  <button type="submit" className="theme-btn border-0 w-100 justify-content-center">
                    <span>Find Orders</span>
                  </button>
                </div>
              </form>
            )}

            {accountTab === 'register' && (
              <form onSubmit={handleRegisterCustomerProfile} className="mb-4 p-3 border rounded">
                <p className="small text-muted mb-3">
                  Save your corporate or personal delivery details and ZRA TPIN once for faster future checkouts.
                </p>
                <div className="row g-2">
                  <div className="col-md-6">
                    <label className="gw-label">Full Name *</label>
                    <input
                      type="text"
                      required
                      className="gw-input"
                      placeholder="Enter your full name"
                      value={registerForm.full_name}
                      onChange={(e) =>
                        setRegisterForm((f) => ({ ...f, full_name: e.target.value }))
                      }
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="gw-label">Email Address *</label>
                    <input
                      type="email"
                      required
                      className="gw-input"
                      placeholder="you@company.co.zm"
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm((f) => ({ ...f, email: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="gw-label">Phone Number</label>
                    <input
                      type="text"
                      className="gw-input"
                      placeholder="+260 97..."
                      value={registerForm.phone}
                      onChange={(e) => setRegisterForm((f) => ({ ...f, phone: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="gw-label">Company / Organization</label>
                    <input
                      type="text"
                      className="gw-input"
                      placeholder="Optional"
                      value={registerForm.company_name}
                      onChange={(e) =>
                        setRegisterForm((f) => ({ ...f, company_name: e.target.value }))
                      }
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="gw-label">City</label>
                    <input
                      type="text"
                      className="gw-input"
                      value={registerForm.city}
                      onChange={(e) => setRegisterForm((f) => ({ ...f, city: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="gw-label">ZRA TPIN (Optional)</label>
                    <input
                      type="text"
                      className="gw-input"
                      placeholder="For VAT invoices"
                      value={registerForm.tpin}
                      onChange={(e) => setRegisterForm((f) => ({ ...f, tpin: e.target.value }))}
                    />
                  </div>
                  <div className="col-12">
                    <label className="gw-label">Default Delivery Address</label>
                    <input
                      type="text"
                      className="gw-input"
                      placeholder="Plot / Street / Industrial Area"
                      value={registerForm.address}
                      onChange={(e) =>
                        setRegisterForm((f) => ({ ...f, address: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="gwe-ebay-btn-primary mt-3 w-100 justify-content-center"
                >
                  <span>Save Optional Customer Profile</span>
                </button>
              </form>
            )}

            {accountError && <div className="alert alert-danger py-2">{accountError}</div>}
            {accountSavedMsg && <div className="alert alert-success py-2">{accountSavedMsg}</div>}

            {customerAccount && (
              <div className="row g-4">
                <div className="col-md-5">
                  <form onSubmit={handleUpdateCustomerProfile} className="p-3 border rounded">
                    <h5 className="mb-3">Customer Profile</h5>
                    <div className="mb-2">
                      <label className="gw-label">Full Name</label>
                      <input
                        type="text"
                        className="gw-input"
                        value={customerAccount.customer.full_name}
                        onChange={(e) =>
                          setCustomerAccount({
                            ...customerAccount,
                            customer: { ...customerAccount.customer, full_name: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="mb-2">
                      <label className="gw-label">Company / Organization</label>
                      <input
                        type="text"
                        className="gw-input"
                        value={customerAccount.customer.company_name || ''}
                        onChange={(e) =>
                          setCustomerAccount({
                            ...customerAccount,
                            customer: { ...customerAccount.customer, company_name: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="mb-2">
                      <label className="gw-label">Phone Number</label>
                      <input
                        type="text"
                        className="gw-input"
                        value={customerAccount.customer.phone || ''}
                        onChange={(e) =>
                          setCustomerAccount({
                            ...customerAccount,
                            customer: { ...customerAccount.customer, phone: e.target.value },
                          })
                        }
                      />
                    </div>
                    <div className="mb-3">
                      <label className="gw-label">Default Delivery Address</label>
                      <input
                        type="text"
                        className="gw-input"
                        value={customerAccount.customer.address || ''}
                        onChange={(e) =>
                          setCustomerAccount({
                            ...customerAccount,
                            customer: { ...customerAccount.customer, address: e.target.value },
                          })
                        }
                      />
                    </div>
                    <button type="submit" className="theme-btn border-0 w-100 justify-content-center">
                      <span>Save Profile Changes</span>
                    </button>
                  </form>
                </div>

                <div className="col-md-7">
                  <h5 className="mb-3">
                    Your Order History ({customerAccount.orders?.length || 0} orders)
                  </h5>
                  {customerAccount.orders?.length === 0 ? (
                    <p className="text-muted">No orders placed under this email yet.</p>
                  ) : (
                    <div className="d-flex flex-column gap-2" style={{ maxHeight: '340px', overflowY: 'auto' }}>
                      {customerAccount.orders.map((ord) => (
                        <div key={ord.order_number} className="p-3 border rounded">
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <strong>{ord.order_number}</strong>
                            <span className="gw-badge-red">{ord.order_status}</span>
                          </div>
                          <div className="small text-muted mb-1">
                            Payment: {ord.payment_method} ({ord.payment_status}) | Tracking:{' '}
                            <strong>{ord.tracking_number}</strong>
                          </div>
                          <div className="d-flex justify-content-between align-items-center pt-1 border-top">
                            <span className="small">
                              {ord.items?.length || 0} item(s) • {ord.delivery_city}
                            </span>
                            <strong>{formatZMW(ord.total_amount)}</strong>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
