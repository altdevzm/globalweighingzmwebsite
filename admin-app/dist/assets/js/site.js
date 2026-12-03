/* Global Weighing Equipment — small, dependency-free interactions */
(function () {
  'use strict';

  function onReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  onReady(function () {
    /* ---- Sticky header -------------------------------------------------- */
    var header = document.querySelector('.header-new');
    if (header && !document.body.classList.contains('page-contact-us')) {
      var headerWrap = header.closest('.header-section-new');
      var trigger = headerWrap ? headerWrap.offsetTop + headerWrap.offsetHeight : 190;
      var applySticky = function () {
        if (window.scrollY > trigger) {
          header.classList.add('is-stuck');
        } else if (window.scrollY < 4) {
          header.classList.remove('is-stuck');
        }
      };
      window.addEventListener('scroll', applySticky, { passive: true });
      applySticky();
    }

    /* ---- Off-canvas menu ------------------------------------------------ */
    var offcanvas = document.querySelector('.offcanvas__info');
    var overlay = document.querySelector('.offcanvas__overlay');
    var openButtons = document.querySelectorAll('.sidebar__toggle');
    var closeButton = document.querySelector('.offcanvas__close button');

    function openOffcanvas() {
      if (!offcanvas) return;
      offcanvas.classList.add('info-open');
      if (overlay) overlay.classList.add('overlay-open');
      document.body.style.overflow = 'hidden';
    }

    function closeOffcanvas() {
      if (!offcanvas) return;
      offcanvas.classList.remove('info-open');
      if (overlay) overlay.classList.remove('overlay-open');
      document.body.style.overflow = '';
    }

    openButtons.forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        openOffcanvas();
      });
    });
    if (closeButton) closeButton.addEventListener('click', closeOffcanvas);
    if (overlay) overlay.addEventListener('click', closeOffcanvas);

    document.querySelectorAll('.mean-expand').forEach(function (toggle) {
      toggle.addEventListener('click', function (e) {
        e.preventDefault();
        var submenu = toggle.parentElement.querySelector('.sub-menu');
        if (submenu) submenu.classList.toggle('is-open');
      });
    });

    /* ---- Search overlay ------------------------------------------------- */
    var searchWrap = document.querySelector('.search-wrap');
    var searchTrigger = document.querySelector('.search-trigger');
    var searchClose = document.querySelector('.search-close');

    if (searchTrigger && searchWrap) {
      searchTrigger.addEventListener('click', function (e) {
        e.preventDefault();
        searchWrap.classList.add('search-open');
        document.body.style.overflow = 'hidden';
        var input = searchWrap.querySelector('input');
        if (input) setTimeout(function () { input.focus(); }, 60);
      });
    }

    function closeSearch() {
      if (!searchWrap) return;
      searchWrap.classList.remove('search-open');
      document.body.style.overflow = '';
    }

    if (searchClose) searchClose.addEventListener('click', closeSearch);
    if (searchWrap) {
      searchWrap.addEventListener('click', function (e) {
        if (e.target === searchWrap) closeSearch();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeSearch();
        closeOffcanvas();
      }
    });

    /* ---- Lightweight accordion (Bootstrap-compatible markup) ------------ */
    document.querySelectorAll('.faq-accordion .accordion-button').forEach(function (button) {
      button.addEventListener('click', function (e) {
        e.preventDefault();
        var targetSelector = button.getAttribute('data-bs-target');
        if (!targetSelector) return;
        var target = document.querySelector(targetSelector);
        if (!target) return;
        var parentSelector = button.getAttribute('data-bs-parent') || '.accordion';
        var parent = document.querySelector(parentSelector);
        var isOpen = target.classList.contains('show');

        if (parent) {
          parent.querySelectorAll('.accordion-collapse.show').forEach(function (panel) {
            panel.classList.remove('show');
          });
          parent.querySelectorAll('.accordion-button').forEach(function (btn) {
            btn.classList.add('collapsed');
            btn.setAttribute('aria-expanded', 'false');
          });
        } else {
          target.classList.remove('show');
        }

        if (!isOpen) {
          target.classList.add('show');
          button.classList.remove('collapsed');
          button.setAttribute('aria-expanded', 'true');
        }
      });
    });

    /* ---- Counters -------------------------------------------------------- */
    var counters = document.querySelectorAll('.elementor-counter-number[data-to-value]');
    function animateCounter(el) {
      if (el.dataset.done === '1') return;
      el.dataset.done = '1';
      var to = parseFloat(el.getAttribute('data-to-value')) || 0;
      var from = parseFloat(el.getAttribute('data-from-value')) || 0;
      var duration = parseInt(el.getAttribute('data-duration'), 10) || 1200;
      var start = null;
      var delimiter = el.getAttribute('data-delimiter') || '';

      function frame(now) {
        if (!start) start = now;
        var progress = Math.min((now - start) / duration, 1);
        var value = Math.round(from + (to - from) * progress);
        var text = String(value);
        if (delimiter) {
          text = text.replace(/\B(?=(\d{3})+(?!\d))/g, delimiter);
        }
        el.textContent = text;
        if (progress < 1) requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCounter(entry.target);
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.35 });
      counters.forEach(function (counter) { observer.observe(counter); });
    } else {
      counters.forEach(animateCounter);
    }

    /* ---- Sliders --------------------------------------------------------- */
    function initSliders() {
      if (typeof window.Swiper !== 'function') return;

      document.querySelectorAll('.service-slider-2').forEach(function (el) {
        var scope = el.closest('.e-con-inner') || el.closest('.elementor-element');
        var next = scope ? scope.querySelector('.array-next') : null;
        var prev = scope ? scope.querySelector('.array-prev') : null;
        var serviceOptions = {
          loop: true,
          spaceBetween: 30,
          speed: 2000,
          grabCursor: true,
          watchOverflow: true,
          autoplay: { delay: 2000, disableOnInteraction: false },
          slidesPerView: 1,
          breakpoints: {
            0: { slidesPerView: 1 },
            575: { slidesPerView: 1 },
            767: { slidesPerView: 2 },
            991: { slidesPerView: 2 },
            1199: { slidesPerView: 3 },
            1399: { slidesPerView: 4 }
          }
        };
        if (next && prev) {
          serviceOptions.navigation = { nextEl: next, prevEl: prev };
        }
        new window.Swiper(el, serviceOptions);
      });

      document.querySelectorAll('.project-slider').forEach(function (el) {
        var scope = el.closest('.e-con-inner') || el.closest('.elementor-element');
        var next = scope ? scope.querySelector('.array-next') : null;
        var prev = scope ? scope.querySelector('.array-prev') : null;
        var projectOptions = {
          loop: true,
          centeredSlides: true,
          spaceBetween: 30,
          speed: 2000,
          grabCursor: true,
          watchOverflow: true,
          autoplay: { delay: 2000, disableOnInteraction: false },
          slidesPerView: 1,
          breakpoints: {
            0: { slidesPerView: 1 },
            575: { slidesPerView: 1 },
            767: { slidesPerView: 2 },
            991: { slidesPerView: 2 },
            1199: { slidesPerView: 3 }
          }
        };
        if (next && prev) {
          projectOptions.navigation = { nextEl: next, prevEl: prev };
        }
        var dots = el.parentElement.querySelector('.project-dot');
        if (dots) {
          projectOptions.pagination = { el: dots, clickable: true };
        }
        new window.Swiper(el, projectOptions);
      });
    }

    if (typeof window.Swiper === 'function') {
      initSliders();
    } else {
      window.addEventListener('load', initSliders);
    }

    /* ---- Back to top ----------------------------------------------------- */
    var backTop = document.querySelector('.back-to-top');
    if (backTop) {
      var toggleBackTop = function () {
        if (window.scrollY > 500) {
          backTop.classList.add('is-visible');
        } else {
          backTop.classList.remove('is-visible');
        }
      };
      window.addEventListener('scroll', toggleBackTop, { passive: true });
      toggleBackTop();
      backTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    /* ---- Remove Elementor's stale device-mode flag ---------------------- */
    document.body.removeAttribute('data-elementor-device-mode');
  });
})();
