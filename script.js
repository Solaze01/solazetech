(() => {
  const body = document.body;
  const themeToggle = document.querySelector('.theme-toggle');
  const menuToggle = document.querySelector('.menu-toggle');
  const navLinks = document.querySelector('.nav-links');
  const currentYear = document.getElementById('current-year');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const contactSection = document.querySelector('#contact');
  let calPromise;

  const loadCal = () => {
    if (calPromise) return calPromise;
    calPromise = new Promise((resolve, reject) => {
      const calBootstrap = window.Cal = window.Cal || function () {
        const cal = window.Cal;
        const args = arguments;
        if (!cal.loaded) {
          cal.ns = {};
          cal.q = cal.q || [];
          const script = document.createElement('script');
          script.src = 'https://app.cal.com/embed/embed.js';
          script.async = true;
          script.onload = () => resolve(window.Cal);
          script.onerror = () => {
            cal.loaded = false;
            calPromise = null;
            reject(new Error('Cal.com embed failed to load'));
          };
          document.head.appendChild(script);
          cal.loaded = true;
        }
        if (args[0] === 'init') {
          const api = function () {
            api.q = api.q || [];
            api.q.push(arguments);
          };
          api.q = api.q || [];
          const namespace = args[1];
          if (typeof namespace === 'string') {
            cal.ns[namespace] = cal.ns[namespace] || api;
            cal.ns[namespace].q.push(args);
            cal.q.push(['initNamespace', namespace]);
          } else cal.q.push(args);
          return;
        }
        cal.q.push(args);
      };
      calBootstrap('init', 'quickcall', { origin: 'https://app.cal.com' });
    });
    return calPromise;
  };

  const syncCalTheme = () => {
    if (window.Cal?.ns?.quickcall) {
      window.Cal.ns.quickcall('ui', { theme: body.classList.contains('dark-theme') ? 'dark' : 'light' });
    }
  };

  const markCalendarUnavailable = () => {
    const calendar = document.querySelector('.cal-inline-container');
    calendar?.classList.add('is-unavailable');
    const loadingMessage = calendar?.querySelector('.cal-loading');
    if (loadingMessage) loadingMessage.textContent = 'Calendar unavailable right now. Use the booking link below.';
  };

  const initializeCalInline = () => {
    const calReady = loadCal();
    const Cal = window.Cal;
    if (!Cal.ns?.quickcall) {
      markCalendarUnavailable();
      return calReady;
    }
    const calendar = document.querySelector('.cal-inline-container');
    const loadingMessage = calendar?.querySelector('.cal-loading');
    let calendarTimeout;
    const frameObserver = calendar ? new MutationObserver(() => {
      if (calendar.querySelector('iframe')) {
        calendar.classList.remove('is-unavailable');
        loadingMessage?.remove();
        frameObserver.disconnect();
        window.clearTimeout(calendarTimeout);
      }
    }) : null;
    if (calendar && frameObserver) {
      frameObserver.observe(calendar, { childList: true, subtree: true });
      calendarTimeout = window.setTimeout(() => {
        if (!calendar.querySelector('iframe')) markCalendarUnavailable();
        frameObserver.disconnect();
      }, 15000);
    }
    Cal.ns.quickcall('inline', {
      elementOrSelector: '#my-cal-inline-quickcall',
      config: {
        layout: 'month_view',
        useSlotsViewOnSmallScreen: 'true',
        theme: body.classList.contains('dark-theme') ? 'dark' : 'light'
      },
      calLink: 'solaze/quickcall'
    });
    Cal.ns.quickcall('ui', { hideEventTypeDetails: false, layout: 'month_view' });
    if (calendar?.querySelector('iframe')) {
      calendar.classList.remove('is-unavailable');
      loadingMessage?.remove();
      frameObserver?.disconnect();
      window.clearTimeout(calendarTimeout);
    }
    return calReady.catch(markCalendarUnavailable);
  };

  if (contactSection && 'IntersectionObserver' in window) {
    const calObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        initializeCalInline();
        calObserver.disconnect();
      }
    }, { rootMargin: '300px 0px' });
    calObserver.observe(contactSection);
  } else if (contactSection) initializeCalInline();

  document.querySelectorAll('[data-cal-link="solaze/quickcall"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      loadCal().then((Cal) => {
        if (Cal.ns?.quickcall) Cal.ns.quickcall('modal', { calLink: 'solaze/quickcall', config: { layout: 'month_view' } });
        else window.location.href = link.href;
      }).catch(() => { window.location.href = link.href; });
    });
  });

  themeToggle?.addEventListener('click', () => window.setTimeout(syncCalTheme, 0));

  if (currentYear) currentYear.textContent = new Date().getFullYear();

  const setTheme = (theme) => {
    const dark = theme === 'dark';
    body.classList.toggle('dark-theme', dark);
    themeToggle?.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    themeColor?.setAttribute('content', dark ? '#0b0f19' : '#f4f6f8');
  };

  let savedTheme = null;
  try { savedTheme = localStorage.getItem('solazetech-theme'); } catch (_) { /* storage is optional */ }
  setTheme(savedTheme || 'dark');

  themeToggle?.addEventListener('click', () => {
    const nextTheme = body.classList.contains('dark-theme') ? 'light' : 'dark';
    setTheme(nextTheme);
    try { localStorage.setItem('solazetech-theme', nextTheme); } catch (_) { /* storage is optional */ }
  });

  const closeMenu = () => {
    navLinks?.classList.remove('is-open');
    menuToggle?.setAttribute('aria-expanded', 'false');
    menuToggle?.setAttribute('aria-label', 'Open navigation');
  };

  menuToggle?.addEventListener('click', () => {
    const isOpen = navLinks?.classList.toggle('is-open') ?? false;
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
  });

  navLinks?.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
  const sectionLinks = [...(navLinks?.querySelectorAll('a[href^="#"]:not(.nav-contact)') || [])];
  const observedSections = sectionLinks.map((link) => document.querySelector(link.getAttribute('href'))).filter(Boolean);
  const sectionVisibility = new Map(observedSections.map((section) => [section, false]));
  const updateActiveSection = () => {
    const visibleSections = observedSections.filter((section) => sectionVisibility.get(section));
    const activeSection = visibleSections.sort((a, b) =>
      Math.abs(a.getBoundingClientRect().top - window.innerHeight * 0.425) -
      Math.abs(b.getBoundingClientRect().top - window.innerHeight * 0.425)
    )[0];
    sectionLinks.forEach((link) => {
      if (activeSection && link.hash === `#${activeSection.id}`) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  let sectionObserver;
  const observeNavSections = () => {
    sectionObserver?.disconnect();
    if (!('IntersectionObserver' in window)) return;
    sectionVisibility.forEach((_, section) => sectionVisibility.set(section, false));
    sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => sectionVisibility.set(entry.target, entry.isIntersecting));
      updateActiveSection();
    }, {
      rootMargin: `-${Math.round(window.innerHeight * 0.4)}px 0px -${Math.round(window.innerHeight * 0.55)}px 0px`,
      threshold: 0
    });
    observedSections.forEach((section) => sectionObserver.observe(section));
  };
  observeNavSections();
  window.addEventListener('resize', observeNavSections);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 680) closeMenu();
  });

  // Reveal content only when animation support is available; otherwise all content stays visible.
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const revealTargets = document.querySelectorAll(
      '.service-strip article, .section-heading, .project-feature, .project-card, .testimonial-layout, .approach-grid > *, .about-grid > *, .contact-panel'
    );
    revealTargets.forEach((item) => item.setAttribute('data-reveal', ''));
    body.classList.add('motion-ready');

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -35px 0px' });

    revealTargets.forEach((item) => revealObserver.observe(item));
  }

  requestAnimationFrame(() => body.classList.add('is-ready'));
})();
