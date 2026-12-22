/* Memorica — interactions & motion */
(function () {
  'use strict';

  var doc = document.documentElement;
  var body = document.body;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var lenis = null;

  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  /* ------------------------------------------------------------------
     Smooth scroll
  ------------------------------------------------------------------ */
  function initLenis() {
    if (reduced || typeof window.Lenis === 'undefined') return;
    lenis = new Lenis({ lerp: 0.095, wheelMultiplier: 1, smoothWheel: true });
    if (hasGsap) {
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      var raf = function (t) { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  function scrollToEl(el, offset) {
    offset = offset == null ? -90 : offset;
    if (lenis) lenis.scrollTo(el, { offset: offset, duration: 1.6 });
    else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: reduced ? 'auto' : 'smooth' });
  }
  function lockScroll(on) {
    if (lenis) { on ? lenis.stop() : lenis.start(); }
    body.style.overflow = on ? 'hidden' : '';
  }

  /* ------------------------------------------------------------------
     Preloader + page transitions
  ------------------------------------------------------------------ */
  var curtain = $('.page-curtain');
  var readyCallbacks = [];
  function onReady(fn) { readyCallbacks.push(fn); }
  function fireReady() {
    body.classList.add('is-ready');
    readyCallbacks.forEach(function (fn) { fn(); });
    readyCallbacks = [];
  }

  function startPage() {
    var visited = doc.classList.contains('visited');
    if (!visited) {
      var loader = $('.preloader');
      var minTime = reduced ? 0 : 2300;
      var t0 = performance.now();
      var done = function () {
        var wait = Math.max(0, minTime - (performance.now() - t0));
        setTimeout(function () {
          if (loader) loader.classList.add('is-done');
          try { sessionStorage.setItem('mm-visited', '1'); } catch (e) {}
          setTimeout(fireReady, reduced ? 0 : 450);
        }, wait);
      };
      if (document.readyState === 'complete') done(); else window.addEventListener('load', done);
      setTimeout(done, 5000);
    } else {
      if (curtain) {
        curtain.classList.add('is-leaving');
        setTimeout(function () { curtain.classList.remove('is-leaving'); curtain.classList.add('is-idle'); }, 1000);
      }
      setTimeout(fireReady, reduced ? 0 : 250);
    }
  }
  var fired = false;
  var _fire = fireReady;
  fireReady = function () { if (fired) return; fired = true; _fire(); };

  function initTransitions() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(mailto|tel|https?:|javascript)/i.test(href)) return;
      var url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.hash) {
        var t = document.getElementById(url.hash.slice(1));
        if (t) { e.preventDefault(); closeMenu(); scrollToEl(t); }
        return;
      }
      if (reduced || !curtain) return;
      e.preventDefault();
      closeMenu();
      curtain.classList.remove('is-leaving');
      void curtain.offsetWidth;
      curtain.classList.add('is-covering');
      setTimeout(function () { location.href = a.href; }, 720);
    });
    window.addEventListener('pageshow', function (e) {
      if (e.persisted && curtain) {
        curtain.classList.remove('is-covering');
        curtain.classList.add('is-idle');
      }
    });
  }

  /* ------------------------------------------------------------------
     Header + mobile menu
  ------------------------------------------------------------------ */
  var header = $('[data-header]');
  var lastY = 0;
  function onScrollHeader() {
    var y = window.scrollY || 0;
    if (!header) return;
    header.classList.toggle('is-scrolled', y > 40);
    var hide = y > 420 && y > lastY + 2 && !body.classList.contains('menu-open');
    var show = y < lastY - 2 || y < 420;
    if (hide) header.classList.add('is-hidden');
    else if (show) header.classList.remove('is-hidden');
    lastY = y;
  }
  function closeMenu() {
    if (!body.classList.contains('menu-open')) return;
    body.classList.remove('menu-open');
    var t = $('[data-menu-toggle]');
    if (t) { t.setAttribute('aria-expanded', 'false'); t.setAttribute('aria-label', 'Open menu'); }
    var m = $('[data-menu]'); if (m) m.setAttribute('aria-hidden', 'true');
    lockScroll(false);
  }
  function initMenu() {
    var t = $('[data-menu-toggle]');
    if (!t) return;
    t.addEventListener('click', function () {
      var open = !body.classList.contains('menu-open');
      if (!open) return closeMenu();
      body.classList.add('menu-open');
      t.setAttribute('aria-expanded', 'true');
      t.setAttribute('aria-label', 'Close menu');
      $('[data-menu]').setAttribute('aria-hidden', 'false');
      lockScroll(true);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  }

  /* ------------------------------------------------------------------
     Text splitting
  ------------------------------------------------------------------ */
  function splitWords(el) {
    var i = 0;
    function walk(node, into) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var parts = n.textContent.split(/(\s+)/);
          var frag = document.createDocumentFragment();
          parts.forEach(function (p) {
            if (!p) return;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
            var w = document.createElement('span'); w.className = 'w';
            var inner = document.createElement('span'); inner.textContent = p;
            inner.style.setProperty('--i', i++);
            w.appendChild(inner); frag.appendChild(w);
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') {
          walk(n);
        }
      });
    }
    walk(el);
    el.classList.add('split');
  }

  /* ------------------------------------------------------------------
     Reveal on scroll
  ------------------------------------------------------------------ */
  function initReveals() {
    $$('[data-split]').forEach(splitWords);
    $$('[data-stagger]').forEach(function (p) {
      var step = parseFloat(p.getAttribute('data-stagger')) || 0.08;
      Array.prototype.slice.call(p.children).forEach(function (c, i) {
        c.style.setProperty('--d', (i * step).toFixed(2) + 's');
      });
    });
    var els = $$('[data-reveal], [data-split]');
    if (!('IntersectionObserver' in window) || reduced) {
      els.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    // Clipped media report as invisible to IntersectionObserver, so watch a
    // proxy (the parent) for those and reveal the media itself.
    var proxies = new Map();
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var list = proxies.get(en.target) || [en.target];
        list.forEach(function (t) { t.classList.add('is-in'); });
        if (en.target.matches('[data-reveal], [data-split]')) en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    els.forEach(function (el) {
      var watch = el.getAttribute('data-reveal') === 'media' ? el.parentElement : el;
      if (watch !== el) { var l = proxies.get(watch) || []; l.push(el); proxies.set(watch, l); }
      io.observe(watch);
    });
  }

  /* Word-by-word highlight tied to scroll */
  function initHighlight() {
    $$('[data-highlight]').forEach(function (el) {
      var words = [];
      (function walk(node, accent) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (p) {
              if (!p) return;
              if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
              var s = document.createElement('span'); s.className = 'hw' + (accent ? ' accent' : ''); s.textContent = p;
              words.push(s); frag.appendChild(s);
            });
            node.replaceChild(frag, n);
          } else if (n.nodeType === 1) walk(n, accent || n.tagName === 'EM' || n.tagName === 'STRONG');
        });
      })(el, false);
      if (!hasGsap || reduced) { words.forEach(function (w) { w.classList.add('on'); }); return; }
      ScrollTrigger.create({
        trigger: el, start: 'top 82%', end: 'bottom 50%', scrub: true,
        onUpdate: function (self) {
          var n = Math.round(self.progress * words.length);
          words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
        }
      });
    });
  }

  /* Parallax */
  function initParallax() {
    if (!hasGsap || reduced) return;
    $$('[data-speed]').forEach(function (el) {
      var s = parseFloat(el.getAttribute('data-speed')) || 0.1;
      gsap.fromTo(el, { yPercent: -s * 50 }, {
        yPercent: s * 50, ease: 'none',
        scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    $$('.page-hero-media img').forEach(function (img) {
      gsap.to(img, { yPercent: 12, ease: 'none', scrollTrigger: { trigger: img.closest('.page-hero'), start: 'top top', end: 'bottom top', scrub: true } });
    });
    var heroSlides = $('.hero-slides');
    if (heroSlides) {
      gsap.to(heroSlides, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    }
    $$('[data-scrub-x]').forEach(function (line) {
      gsap.fromTo(line, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: line.closest('[data-scrub-wrap]') || line, start: 'top 75%', end: 'bottom 60%', scrub: true } });
    });
    $$('[data-scrub-y]').forEach(function (line) {
      gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: line.parentElement.parentElement, start: 'top 60%', end: 'bottom 60%', scrub: true } });
    });
  }

  /* Counters */
  function initCounters() {
    var els = $$('[data-count]');
    if (!els.length) return;
    var run = function (el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var suffix = el.getAttribute('data-suffix') || '';
      if (reduced) { el.textContent = target + suffix; return; }
      var t0 = null, dur = 1800;
      var step = function (t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur);
        var e = 1 - Math.pow(1 - p, 4);
        el.textContent = Math.round(target * e) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { run(x.target); io.unobserve(x.target); } });
    }, { threshold: 0.6 });
    els.forEach(function (el) { el.textContent = '0' + (el.getAttribute('data-suffix') || ''); io.observe(el); });
  }

  /* ------------------------------------------------------------------
     Hero slideshow
  ------------------------------------------------------------------ */
  function initHero() {
    var hero = $('[data-hero]');
    if (!hero) return;
    var slides = $$('.hero-slide', hero);
    var bars = $$('.hero-progress button', hero);
    var cap = $('[data-hero-caption]', hero);
    var num = $('[data-hero-num]', hero);
    var idx = 0, timer = null;
    function go(n) {
      slides[idx].classList.remove('is-active');
      bars.forEach(function (b, i) { b.classList.remove('is-active'); b.classList.toggle('is-done', i < n); });
      idx = (n + slides.length) % slides.length;
      if (idx === 0) bars.forEach(function (b) { b.classList.remove('is-done'); });
      slides[idx].classList.add('is-active');
      void bars[idx].offsetWidth;
      bars[idx].classList.add('is-active');
      if (cap) { cap.style.opacity = 0; setTimeout(function () { cap.textContent = slides[idx].getAttribute('data-caption') || ''; cap.style.opacity = 1; }, 300); }
      if (num) num.textContent = ('0' + (idx + 1)).slice(-2);
      clearTimeout(timer);
      timer = setTimeout(function () { go(idx + 1); }, 6500);
    }
    bars.forEach(function (b, i) { b.addEventListener('click', function () { go(i); }); });
    onReady(function () { go(0); });
  }

  /* ------------------------------------------------------------------
     Horizontal scroll gallery
  ------------------------------------------------------------------ */
  function initHScroll() {
    $$('[data-hscroll]').forEach(function (sec) {
      var vp = $('.hscroll-viewport', sec), track = $('.hscroll-track', sec), bar = $('.hs-progress span', sec);
      var desktop = window.matchMedia('(min-width: 961px)').matches && finePointer && !reduced && hasGsap;
      if (!desktop) {
        sec.classList.add('native');
        vp.addEventListener('scroll', function () {
          var max = vp.scrollWidth - vp.clientWidth;
          if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? vp.scrollLeft / max : 0) + ')';
        }, { passive: true });
        return;
      }
      var dist = function () { return Math.max(0, track.scrollWidth - window.innerWidth); };
      gsap.to(track, {
        x: function () { return -dist(); }, ease: 'none',
        scrollTrigger: {
          trigger: sec, start: 'top top', end: function () { return '+=' + dist(); },
          pin: true, scrub: 0.8, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: function (s) { if (bar) bar.style.transform = 'scaleX(' + s.progress + ')'; }
        }
      });
    });
  }

  /* ------------------------------------------------------------------
     Accordions (FAQ + service rows)
  ------------------------------------------------------------------ */
  function initAccordions() {
    $$('[data-acc-head]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var item = btn.closest('[data-acc-item]');
        var group = btn.closest('[data-accordion]');
        var open = !item.classList.contains('is-open');
        if (group && group.hasAttribute('data-single')) {
          $$('[data-acc-item].is-open', group).forEach(function (o) { if (o !== item) { o.classList.remove('is-open'); var h = $('[data-acc-head]', o); if (h) h.setAttribute('aria-expanded', 'false'); } });
        }
        item.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (hasGsap) setTimeout(function () { ScrollTrigger.refresh(); }, 820);
      });
    });
  }

  /* ------------------------------------------------------------------
     Reviews slider
  ------------------------------------------------------------------ */
  function initReviews() {
    var root = $('[data-reviews]');
    if (!root) return;
    var items = $$('.review', root);
    var imgs = $$('.reviews-media img', root);
    var count = $('[data-review-num]', root);
    var i = 0, timer;
    function show(n) {
      items[i].classList.remove('is-active');
      if (imgs[i]) imgs[i].style.opacity = 0;
      i = (n + items.length) % items.length;
      items[i].classList.add('is-active');
      if (imgs[i]) imgs[i].style.opacity = 1;
      if (count) count.textContent = ('0' + (i + 1)).slice(-2);
      clearTimeout(timer); timer = setTimeout(function () { show(i + 1); }, 9000);
    }
    imgs.forEach(function (im, k) { im.style.opacity = k === 0 ? 1 : 0; im.style.position = 'absolute'; im.style.inset = 0; });
    $('[data-review-prev]', root).addEventListener('click', function () { show(i - 1); });
    $('[data-review-next]', root).addEventListener('click', function () { show(i + 1); });
    root.addEventListener('mouseenter', function () { clearTimeout(timer); });
    root.addEventListener('mouseleave', function () { clearTimeout(timer); timer = setTimeout(function () { show(i + 1); }, 6000); });
    timer = setTimeout(function () { show(1); }, 9000);
  }

  /* ------------------------------------------------------------------
     Cursor + magnetic buttons
  ------------------------------------------------------------------ */
  function initCursor() {
    var c = $('.cursor');
    if (!c || !finePointer || reduced) return;
    body.classList.add('has-cursor');
    var dot = $('.cursor-dot', c), ring = $('.cursor-ring', c), label = $('.cursor-label', c);
    var mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener('mousemove', function (e) {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = 'translate3d(' + mx + 'px,' + my + 'px,0)';
    }, { passive: true });
    (function loop() {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      ring.style.transform = 'translate3d(' + rx + 'px,' + ry + 'px,0)';
      requestAnimationFrame(loop);
    })();
    document.addEventListener('mouseover', function (e) {
      var v = e.target.closest('[data-cursor]');
      var l = e.target.closest('a, button, [role="button"], input, select, textarea, label');
      c.classList.toggle('is-view', !!v);
      c.classList.toggle('is-link', !v && !!l);
      if (v) label.textContent = v.getAttribute('data-cursor') || 'View';
    });
    document.addEventListener('mouseleave', function () { c.classList.add('is-hidden'); });
    document.addEventListener('mouseenter', function () { c.classList.remove('is-hidden'); });
  }
  function initMagnetic() {
    if (!finePointer || reduced) return;
    $$('[data-magnetic]').forEach(function (el) {
      el.addEventListener('mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
        el.style.transform = 'translate(' + x * 0.22 + 'px,' + y * 0.32 + 'px)';
      });
      el.addEventListener('mouseleave', function () { el.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------------
     Modal (lightbox + video)
  ------------------------------------------------------------------ */
  var modal = $('[data-modal]');
  var mItems = [], mIndex = 0, lastFocus = null;
  function renderModal() {
    var stage = $('[data-modal-stage]', modal), cap = $('[data-modal-caption]', modal);
    var it = mItems[mIndex];
    stage.innerHTML = '';
    stage.style.animation = 'none'; void stage.offsetWidth; stage.style.animation = '';
    if (it.video) {
      var f = document.createElement('iframe');
      f.src = /^https:\/\//.test(it.video) ? it.video : 'https://drive.google.com/file/d/' + it.video + '/preview';
      f.allow = 'autoplay; fullscreen';
      f.setAttribute('allowfullscreen', '');
      f.title = it.caption || 'Memorica video';
      if (it.vertical) f.className = 'vertical';
      stage.appendChild(f);
    } else {
      var img = document.createElement('img');
      img.src = it.src; img.alt = it.caption || '';
      stage.appendChild(img);
    }
    cap.textContent = it.caption || '';
    modal.classList.toggle('single', mItems.length < 2);
  }
  function openModal(items, index) {
    if (!modal) return;
    mItems = items; mIndex = index || 0; lastFocus = document.activeElement;
    modal.hidden = false; renderModal(); lockScroll(true);
    $('.modal-close', modal).focus();
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true; $('[data-modal-stage]', modal).innerHTML = ''; lockScroll(false);
    if (lastFocus) lastFocus.focus();
  }
  function stepModal(d) { mIndex = (mIndex + d + mItems.length) % mItems.length; renderModal(); }
  function initModal() {
    if (!modal) return;
    $$('[data-modal-close]', modal).forEach(function (b) { b.addEventListener('click', closeModal); });
    $('[data-modal-prev]', modal).addEventListener('click', function () { stepModal(-1); });
    $('[data-modal-next]', modal).addEventListener('click', function () { stepModal(1); });
    document.addEventListener('keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') closeModal();
      if (e.key === 'ArrowRight') stepModal(1);
      if (e.key === 'ArrowLeft') stepModal(-1);
    });
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-lightbox]');
      if (!t) return;
      e.preventDefault();
      var group = t.getAttribute('data-lightbox');
      var list = $$('[data-lightbox="' + group + '"]').filter(function (x) { return !x.classList.contains('is-hidden') && x.offsetParent !== null; });
      var items = list.map(function (x) {
        return { src: x.getAttribute('data-src') || ($('img', x) || {}).src, video: x.getAttribute('data-video'), vertical: x.hasAttribute('data-vertical'), caption: x.getAttribute('data-caption') || '' };
      });
      openModal(items, Math.max(0, list.indexOf(t)));
    });
  }

  /* ------------------------------------------------------------------
     Gallery tabs + filters
  ------------------------------------------------------------------ */
  function initGallery() {
    var tabs = $$('[data-tab]');
    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        var name = t.getAttribute('data-tab');
        tabs.forEach(function (x) { x.classList.toggle('is-active', x === t); x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
        $$('[data-panel]').forEach(function (p) {
          var on = p.getAttribute('data-panel') === name;
          p.hidden = !on;
          if (on) $$('[data-reveal]', p).forEach(function (r) { r.classList.add('is-in'); });
        });
        if (hasGsap) ScrollTrigger.refresh();
      });
    });
    var filters = $$('[data-filter]');
    filters.forEach(function (f) {
      f.addEventListener('click', function () {
        var cat = f.getAttribute('data-filter');
        filters.forEach(function (x) { x.classList.toggle('is-active', x === f); });
        $$('.m-item').forEach(function (it) {
          var show = cat === 'all' || (' ' + it.getAttribute('data-cat') + ' ').indexOf(' ' + cat + ' ') > -1;
          it.classList.toggle('is-hidden', !show);
          if (show) it.classList.add('is-in');
        });
        if (hasGsap) ScrollTrigger.refresh();
      });
    });
  }

  /* ------------------------------------------------------------------
     Services: hover image preview
  ------------------------------------------------------------------ */
  function initHoverPreview() {
    if (!finePointer) return;
    $$('[data-preview-group]').forEach(function (group) {
      var box = document.createElement('div'); box.className = 'hover-preview';
      var map = {};
      $$('[data-preview]', group).forEach(function (row) {
        var src = row.getAttribute('data-preview');
        if (!map[src]) { var im = new Image(); im.src = src; im.alt = ''; box.appendChild(im); map[src] = im; }
      });
      body.appendChild(box);
      var x = 0, y = 0, cx = 0, cy = 0, on = false;
      (function loop() { cx += (x - cx) * 0.14; cy += (y - cy) * 0.14; box.style.left = (cx + 30) + 'px'; box.style.top = (cy - 180) + 'px'; requestAnimationFrame(loop); })();
      $$('[data-preview]', group).forEach(function (row) {
        row.addEventListener('mouseenter', function () {
          if (row.closest('.is-open')) return;
          Object.keys(map).forEach(function (k) { map[k].classList.toggle('is-on', k === row.getAttribute('data-preview')); });
          box.classList.add('is-on'); on = true;
        });
        row.addEventListener('mouseleave', function () { box.classList.remove('is-on'); on = false; });
        row.addEventListener('mousemove', function (e) { x = e.clientX; y = e.clientY; if (!on) { cx = x; cy = y; } });
        row.addEventListener('click', function () { box.classList.remove('is-on'); });
      });
    });
  }

  /* ------------------------------------------------------------------
     Events: chapter rail + sub-event drawer
  ------------------------------------------------------------------ */
  function initChapters() {
    var rail = $('.chapter-rail');
    var chapters = $$('.chapter');
    if (rail && chapters.length) {
      var links = $$('a', rail);
      var io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (x.isIntersecting) {
            links.forEach(function (l) { l.classList.toggle('is-active', l.getAttribute('href') === '#' + x.target.id); });
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      chapters.forEach(function (c) { io.observe(c); });
      var firstCh = chapters[0], lastCh = chapters[chapters.length - 1];
      var check = function () {
        var a = firstCh.getBoundingClientRect().top < innerHeight * 0.5;
        var b = lastCh.getBoundingClientRect().bottom > innerHeight * 0.5;
        rail.classList.toggle('is-visible', a && b);
      };
      window.addEventListener('scroll', check, { passive: true }); check();
    }

    var drawer = $('[data-drawer]');
    var dataEl = $('#sub-events');
    if (!drawer || !dataEl) return;
    var data = JSON.parse(dataEl.textContent);
    var lastFocusEl = null;
    function open(chapterKey, name) {
      var ch = data[chapterKey]; if (!ch) return;
      var sub = ch.subs[name] || {};
      lastFocusEl = document.activeElement;
      drawer.style.setProperty('--accent', ch.accent);
      $('[data-d-img]', drawer).src = sub.img || ch.img;
      $('[data-d-kicker]', drawer).textContent = ch.label;
      $('[data-d-title]', drawer).textContent = name;
      $('[data-d-desc]', drawer).textContent = sub.desc || '';
      var ul = $('[data-d-points]', drawer); ul.innerHTML = '';
      (sub.points || []).forEach(function (p) { var li = document.createElement('li'); li.textContent = p; ul.appendChild(li); });
      var cta = $('[data-d-cta]', drawer); cta.href = 'contact.html?event=' + encodeURIComponent(ch.type) + '&sub=' + encodeURIComponent(name);
      drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false');
      lockScroll(true);
      setTimeout(function () { $('.drawer-close', drawer).focus(); }, 50);
    }
    function close() {
      drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); lockScroll(false);
      if (lastFocusEl) lastFocusEl.focus();
    }
    $$('[data-sub]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var parts = chip.getAttribute('data-sub').split('|');
        open(parts[0], parts[1]);
      });
    });
    $$('[data-drawer-close]', drawer).forEach(function (b) { b.addEventListener('click', close); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.classList.contains('is-open')) close(); });
  }

  /* ------------------------------------------------------------------
     Contact form
  ------------------------------------------------------------------ */
  // Every booking / consultation request is delivered to this inbox.
  var FORM_TO = 'hello@memorica.events';
  function initForm() {
    var form = $('[data-contact-form]');
    if (!form) return;
    var card = form.closest('.form-card');
    $$('select', form).forEach(function (s) {
      var sync = function () { s.classList.toggle('has-value', !!s.value); };
      s.addEventListener('change', sync); sync();
    });
    // Prefill from ?event=&sub=
    var params = new URLSearchParams(location.search);
    var ev = params.get('event'), sub = params.get('sub');
    if (ev) {
      var sel = form.elements['eventType'];
      Array.prototype.slice.call(sel.options).forEach(function (o) { if (o.value === ev) sel.value = ev; });
      sel.dispatchEvent(new Event('change'));
    }
    if (sub) { form.elements['message'].value = 'I’m interested in: ' + sub + '. '; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      $$('[required]', form).forEach(function (f) {
        var err = $('.err', f.closest('.field'));
        var bad = !f.value.trim() || (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.value));
        if (err) err.textContent = bad ? (f.type === 'email' && f.value ? 'Please enter a valid email.' : 'This field is required.') : '';
        if (bad) ok = false;
      });
      if (!ok) return;
      var v = function (n) { return (form.elements[n] && form.elements[n].value || '').trim(); };
      if (v('_honey')) return; // spam bot filled the hidden field

      var btn = $('button[type="submit"]', form);
      var btnLabel = $('span', btn);
      var errBox = $('[data-form-error]', form);
      var original = btnLabel.textContent;
      btn.disabled = true; btnLabel.textContent = 'Sending…';
      if (errBox) errBox.hidden = true;

      // Fallback: the visitor's own email app, pre-filled.
      var lines = [
        'Name: ' + v('name'), 'Email: ' + v('email'), 'Phone: ' + v('phone'),
        'Event type: ' + v('eventType'), 'Preferred date: ' + v('date'), 'Guests: ' + v('guests'),
        'Best time to call: ' + v('time'), '', v('message')
      ];
      var mail = 'mailto:' + FORM_TO + '?subject=' + encodeURIComponent('Consultation request — ' + v('eventType') + ' — ' + v('name')) + '&body=' + encodeURIComponent(lines.join('\n'));

      var payload = {
        _subject: 'New booking request — ' + v('eventType') + ' — ' + v('name'),
        _replyto: v('email'),
        _template: 'table',
        _captcha: 'false',
        _autoresponse: 'Thank you for contacting Memorica! We’ve received your request for “' + v('eventType') + '” and a member of our team will get back to you within 24 hours. — Team Memorica · hello@memorica.events · +880 1761-684968',
        'Name': v('name'),
        'Email': v('email'),
        'Phone': v('phone') || '—',
        'Event type': v('eventType'),
        'Preferred date': v('date') || '—',
        'Estimated guests': v('guests') || '—',
        'Best time to call': v('time') || '—',
        'Message': v('message'),
        'Sent from': location.href
      };

      fetch('https://formsubmit.co/ajax/' + FORM_TO, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (String(d.success) !== 'true') throw new Error(d.message || 'Not delivered');
          card.classList.add('is-sent');
          form.reset();
        })
        .catch(function () {
          btn.disabled = false; btnLabel.textContent = original;
          if (errBox) {
            var link = $('a', errBox); if (link) link.href = mail;
            errBox.hidden = false;
          }
        });
    });
  }

  /* ------------------------------------------------------------------
     Boot
  ------------------------------------------------------------------ */
  function boot() {
    $$('[data-year]').forEach(function (y) { y.textContent = new Date().getFullYear(); });
    initLenis();
    initTransitions();
    initMenu();
    initCursor();
    initMagnetic();
    initModal();
    initAccordions();
    initReviews();
    initGallery();
    initHoverPreview();
    initChapters();
    initForm();
    initHero();
    initHighlight();
    initParallax();
    initHScroll();
    initCounters();
    window.addEventListener('scroll', onScrollHeader, { passive: true });
    onScrollHeader();
    onReady(function () {
      initReveals();
      if (hasGsap) ScrollTrigger.refresh();
    });
    startPage();
    window.addEventListener('load', function () { if (hasGsap) ScrollTrigger.refresh(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
