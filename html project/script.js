// Basic site interactivity + GSAP animations
// Requires gsap + ScrollTrigger loaded via <script defer> in the page

document.addEventListener('DOMContentLoaded', () => {
  // small helpers
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));

  // set copyright year
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // NAV: hamburger toggle
  const hamburger = document.querySelector('.hamburger');
  const body = document.body;
  hamburger?.addEventListener('click', () => {
    const expanded = hamburger.getAttribute('aria-expanded') === 'true';
    hamburger.setAttribute('aria-expanded', String(!expanded));
    body.classList.toggle('nav-open', !expanded);
  });

  // Smooth scroll for nav anchors (also closes mobile nav)
  // NOTE: listen on all .site-nav anchors and any anchor carrying data-target.
  const navAnchors = document.querySelectorAll('.site-nav a, a[data-target]');
  navAnchors.forEach(a => {
    a.addEventListener('click', (e) => {
      // handle only internal hash links (fragments). Let external links behave normally.
      const href = a.getAttribute('href') || '';
      const hashIndex = href.indexOf('#');
      const isFragment = href.startsWith('#') || hashIndex !== -1;

      if (!isFragment) return; // allow regular navigation for external URLs

      e.preventDefault();

      // determine fragment id: prefer the fragment in href, fallback to data-target
      const fragment = (hashIndex !== -1) ? href.slice(hashIndex + 1) : (a.dataset.target || '').trim();
      if (!fragment) return;

      // close mobile nav if open
      if (body.classList.contains('nav-open')) {
        body.classList.remove('nav-open');
        hamburger.setAttribute('aria-expanded', 'false');
      }

      // attempt to find target element and smoothly scroll to it
      const target = document.getElementById(fragment);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        // update the hash in the URL without jumping (keeps history nice)
        try { history.replaceState(null, '', `#${fragment}`); } catch (e) { /* ignore */ }
      } else {
        // fallback: if element not found, update hash only (won't navigate away)
        console.warn(`Scroll target not found: #${fragment}`);
        try { history.replaceState(null, '', `#${fragment}`); } catch (e) { /* ignore */ }
      }
    });
  });

  // Highlight active nav item on scroll
  const navLinks = $$('.site-nav a');
  const sections = $$('.section');
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      const id = entry.target.id;
      const link = document.querySelector(`.site-nav a[href="#${id}"]`);
      if (link) link.classList.toggle('active', entry.isIntersecting);
    });
  }, { threshold: 0.6 });

  sections.forEach(s => sectionObserver.observe(s));

  // GSAP Animations
  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    // Landing fade-in
    gsap.from('.landing-inner .title', { y: 30, opacity: 0, duration: 0.9, ease: 'power2.out' });
    gsap.from('.landing-inner .subtitle', { y: 20, opacity: 0, delay: 0.15, duration: 0.8 });
    gsap.from('.landing-inner .scroll-cta', { scale: 0.95, opacity: 0, delay: 0.25, duration: 0.6 });

    // Small reveal for content sections
    gsap.utils.toArray('.content-inner, .section-heading, .history-item, .product-card').forEach(el => {
      gsap.from(el, {
        y: 30, opacity: 0, duration: 0.8, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 85%', toggleActions: 'play none none reverse' }
      });
    });

    // Shop buttons interactive hover
    $$('.product-card').forEach(card => {
      const btn = card.querySelector('.buy-btn');
      card.addEventListener('mouseenter', () => gsap.to(card, { y: -6, boxShadow: '0 14px 34px rgba(16,24,40,0.12)', duration: 0.3 }));
      card.addEventListener('mouseleave', () => gsap.to(card, { y: 0, boxShadow: '0 6px 18px rgba(16,24,40,0.06)', duration: 0.25 }));
      btn?.addEventListener('click', () => {
        // lightweight buy interaction
        gsap.fromTo(btn, { scale: 1 }, { scale: 0.95, duration: 0.06, yoyo: true, repeat: 1 });
        alert('Thanks! This is a demo store — integrate payments to complete purchase.');
      });
    });

    // Page 2: River horizontal animation pinned while scrolling
    const track = document.querySelector('.river-track');
    const viewport = document.querySelector('.river-viewport');

    function setupRiverAnimation() {
      // remove previous ScrollTriggers created for the flow section
      ScrollTrigger.getAll().forEach(st => {
        if (st.trigger && st.trigger.closest && st.trigger.closest('.section-flow')) st.kill();
      });

      if (!track || !viewport) return;

      // compute sizes
      const trackWidth = track.scrollWidth;
      const viewportWidth = document.documentElement.clientWidth;
      const distance = Math.max(0, trackWidth - viewportWidth);

      // ensure track width is explicit
      track.style.width = trackWidth + 'px';

      // main horizontal tween (pins the section)
      // IMPORTANT FIX: use distance for the scroll end so the pinned area duration
      // matches the horizontal travel length. Using trackWidth previously created
      // a very long pin (blank space) after the flow.
      const mainTween = gsap.to(track, {
        x: -distance,
        ease: 'none',
        scrollTrigger: {
          trigger: '.section-flow',
          start: 'top top',
          end: () => `+=${distance}`, // <= change here from trackWidth to distance
          scrub: 0.7,
          pin: true,
          anticipatePin: 1,
          // onUpdate will drive visibility checks for overlays
          onUpdate: self => handleOverlayVisibility()
        }
      });

      // Reset overlay states
      gsap.utils.toArray('.overlay').forEach(ov => {
        gsap.set(ov, { opacity: 0, scale: 0.8 });
        ov.__isVisible = false;
      });

      // Helper: determine which panels are visually centered and animate overlays accordingly
      let rafId = null;
      function handleOverlayVisibility() {
        // throttle using rAF for smoothness
        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          const centerX = window.innerWidth / 2;
          const panels = gsap.utils.toArray('.river-panel');

          panels.forEach(panel => {
            const rect = panel.getBoundingClientRect();
            const panelCenter = rect.left + rect.width / 2;
            const distanceFromCenter = Math.abs(panelCenter - centerX);

            // threshold: when panel center is within 40% of panel width to viewport center
            const threshold = rect.width * 0.4;

            const shouldShow = distanceFromCenter <= threshold;

            // animate overlays in/out based on shouldShow
            const overlays = panel.querySelectorAll('.overlay');
            overlays.forEach(ov => {
              if (shouldShow && !ov.__isVisible) {
                ov.__isVisible = true;
                gsap.killTweensOf(ov);
                gsap.to(ov, { opacity: 1, scale: 1, y: 0, duration: 0.7, ease: 'back.out(1.4)' });
              } else if (!shouldShow && ov.__isVisible) {
                ov.__isVisible = false;
                gsap.killTweensOf(ov);
                gsap.to(ov, { opacity: 0, scale: 0.8, y: 8, duration: 0.45, ease: 'power2.in' });
              }
            });
          });
        });
      }

      // run once to set correct state on load
      handleOverlayVisibility();

      // expose for teardown if needed
      return mainTween;
    }

    setupRiverAnimation();

    // refresh on resize to recalc widths/scroll lengths and re-attach overlay triggers
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        ScrollTrigger.refresh();
        setupRiverAnimation();
      }, 160);
    });
  } else {
    console.warn('GSAP or ScrollTrigger not loaded — animations disabled.');
  }

  // Add this inside the existing DOMContentLoaded handler (place after the sectionObserver setup)
  // It applies a small random rotation to history images on desktop and resets on mobile,
  // and re-applies on resize (debounced).

  (function addHistoryImageRotation() {
    const applyRotation = () => {
      const imgs = document.querySelectorAll('.history-boot .history-img');
      if (!imgs.length) return;

      const isMobile = window.innerWidth < 768; // match CSS breakpoint
      imgs.forEach(img => {
        // Clear inline transform on mobile so images are upright
        if (isMobile) {
          img.style.transform = 'rotate(0deg)';
          return;
        }

        // Slight random rotation between -5deg and 5deg
        const min = -5;
        const max = 5;
        const angle = (Math.random() * (max - min) + min).toFixed(2);
        // Preserve any existing translateX/translateY by only setting rotate,
        // but in case other code sets transform we overwrite to avoid conflicts.
        img.style.transform = `rotate(${angle}deg)`;
      });
    };

    // Debounce helper
    let resizeTimer;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => applyRotation(), 120);
    };

    // Run on DOM ready (ensure images exist) and on resize
    // If this file is the one with the main DOMContentLoaded handler, call from there.
    // Otherwise safe to attach here as it runs immediately — ensure it runs after DOM ready.
    document.addEventListener('DOMContentLoaded', () => {
      applyRotation();
      window.addEventListener('resize', onResize);
    });

    // For single-page hot reloads where script may be evaluated after DOMContentLoaded:
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
      // small timeout to ensure elements rendered
      setTimeout(applyRotation, 60);
      window.addEventListener('resize', onResize);
    }
  })();
});
