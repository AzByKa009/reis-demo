/* Движение. Lenis + GSAP ScrollTrigger + SplitText на общем тикере (studio-kit).
   Три семейства: scrub (линия маршрута, наезд на порт, шторки автовоза), pin (карта «Море»), появление (строки заголовков, раскрытие фото).
   При prefers-reduced-motion — тот же фильм без скролл-сцен: карта сразу со всем путём, всё видно. */
(() => {
  const S = window.SITE, U = window.U;
  if (!S || !U) return;
  const $ = U.$, $$ = U.$$;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- карта «Море» ---------- */
  const seaEl = $('#sea-map');
  let seaMap = null, cams = null, ctry = S.countries[0], lastP = 1;
  const km = () => window.__km || { sea: 1000, land: 6000 };
  const buildMap = () => {
    if (!seaEl || !window.RouteMap) return;
    seaMap = new RouteMap(seaEl, { sea: ctry.sea, land: S.land, port: ctry.port, city: S.city, pad: .06 });
    const mob = innerWidth < 900;
    const seaPts = [...ctry.sea, [ctry.sea[0][0] - 3.5, ctry.sea[0][1] - 2]];
    // кадры камеры обходят заголовок (слева сверху), счётчики (справа сверху) и подпись (слева снизу)
    cams = mob
      ? { sea: seaMap.camFor(seaPts, 0, { x0: .08, x1: .92, y0: .34, y1: .74 }), all: seaMap.camFor([...ctry.sea, ...S.land], 0, { x0: .1, x1: .7, y0: .38, y1: .68 }) }
      : { sea: seaMap.camFor(seaPts, 0, { x0: .36, x1: .8, y0: .16, y1: .92 }), all: seaMap.camFor([...ctry.sea, ...S.land], 0, { x0: .3, x1: .86, y0: .34, y1: .8 }) };
    drawSea(lastP);
  };
  const dayEl = () => $('#cnt-day'), kmEl = () => $('#cnt-km');
  const drawSea = (p) => {
    lastP = p;
    if (!seaMap) return;
    const a = clamp((p - .06) / .6), b = clamp((p - .68) / .3), e = ease(b);
    const q = clamp((b - .4) / .6); // судно идёт по суше, когда камера уже отъехала: не прячется под заголовок
    const c = { s: lerp(cams.sea.s, cams.all.s, e), tx: lerp(cams.sea.tx, cams.all.tx, e), ty: lerp(cams.sea.ty, cams.all.ty, e) };
    seaMap.cam = c; seaMap.progress(a, q);
    const d0 = Math.round(ctry.days * .3), d1 = Math.round(ctry.days * .4);
    const day = q > 0 ? lerp(d1, ctry.days, q) : lerp(d0, d1, a);
    const k = km(); const dist = a * k.sea + q * k.land;
    if (dayEl()) dayEl().textContent = Math.round(day);
    if (kmEl()) kmEl().textContent = U.int(dist);
    seaEl.parentNode.classList.toggle('is-land', b > .05);
  };
  window.__drawSea = drawSea;
  // карта тяжёлая (контуры суши) — строим, когда глава подходит к экрану, а не при загрузке
  const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 400));
  if (seaEl && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); if (!seaMap) buildMap(); } }, { rootMargin: '150% 0px' });
    io.observe(seaEl.closest('.ch') || seaEl);
  } else buildMap();
  document.addEventListener('country', (e) => { ctry = e.detail; if (seaMap) buildMap(); });
  let lastW = innerWidth;
  addEventListener('resize', () => { if (Math.abs(innerWidth - lastW) < 2 && innerWidth < 900) return; /* на телефоне скрывается адресная строка — не перестраиваем */ lastW = innerWidth; if (!seaMap) return; clearTimeout(buildMap.t); buildMap.t = setTimeout(buildMap, 200); });

  if (!window.gsap || !window.ScrollTrigger) { lastP = 1; return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);
  const start = () => {
  const mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: reduce)', () => { lastP = 1; drawSea(1); });

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    document.documentElement.classList.add('js-motion');
    const mob = innerWidth < 900;

    /* 1. Плавный скролл */
    // на телефоне родной скролл лучше и дешевле, Lenis — только для мыши и тачпада
    const fine = matchMedia('(pointer: fine)').matches && window.Lenis;
    const lenis = fine ? new Lenis({ lerp: .1, anchors: { offset: -64 } }) : null;
    const raf = (t) => lenis && lenis.raf(t * 1000);
    if (lenis) { lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(raf); gsap.ticker.lagSmoothing(0); }
    window.__lenis = lenis;

    /* 2. Первый экран: вход сделан на CSS (site.css, конец файла); здесь только параллакс фото */
    if (!mob) gsap.to('.hero__media', { yPercent: 12, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    document.fonts.ready.then(() => {
      idle(() => {
      /* 3. Заголовки глав: разное движение — строки снизу, буквы веером в «Таможне», сжатие в «Ключах» */
      $$('.ch__title[data-split], .dossier__title, .h2, .lead__title').forEach((el) => {
        if (el.closest('.ch--map')) return;
        const chars = el.closest('.ch--editorial');
        SplitText.create(el, {
          type: chars ? 'chars,lines' : 'lines', mask: 'lines', autoSplit: true,
          onSplit: (self) => gsap.from(chars ? self.chars : self.lines, {
            yPercent: chars ? 100 : 110, duration: chars ? .9 : 1.15, ease: 'expo.out', stagger: chars ? .03 : .09,
            scrollTrigger: { trigger: el, start: 'top 86%', once: true },
          }),
        });
      });
      ScrollTrigger.refresh();
      });
    });

    // сцены ниже первого экрана заводим после первой отрисовки: главный поток свободен для героя
    idle(() => {
    /* 4. Сквозная линия маршрута */
    const voyage = $('#voyage');
    gsap.fromTo(voyage, { '--fill': 0 }, { '--fill': 1, ease: 'none', scrollTrigger: { trigger: voyage, start: 'top 60%', end: 'bottom 60%', scrub: .4 } });
    $$('.ch').forEach((ch) => ScrollTrigger.create({ trigger: ch, start: 'top 58%', toggleClass: { targets: ch, className: 'is-passed' } }));

    /* 5. Раскрытие фото: снизу вверх или справа налево */
    $$('.reveal-clip, .reveal-clip--r').forEach((m) => {
      const fromR = m.classList.contains('reveal-clip--r');
      gsap.fromTo(m, { clipPath: fromR ? 'inset(0 0 0 100%)' : 'inset(100% 0 0 0)' }, { clipPath: 'inset(0% 0 0 0%)', duration: 1.4, ease: 'expo.inOut', scrollTrigger: { trigger: m, start: 'top 82%', once: true } });
      gsap.fromTo(m.querySelector('img'), { scale: 1.18 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: m, start: 'top 82%', once: true } });
    });

    /* 6. Порт: медленный наезд со скроллом */
    $$('.js-scale img').forEach((img) => gsap.fromTo(img, { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: img.closest('.ch'), start: 'top bottom', end: 'bottom top', scrub: .5 } }));

    /* 7. Автовоз: шторки раскрываются */
    $$('.js-letter').forEach((m) => {
      gsap.fromTo(m, { clipPath: mob ? 'inset(14% 0% 14% 0%)' : 'inset(24% 8% 24% 8%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: { trigger: m, start: 'top 95%', end: 'center 55%', scrub: .5 } });
      gsap.fromTo(m.querySelector('img'), { scale: 1.2 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: .5 } });
    });

    /* 8. Вершина: карта «Море» закреплена, судно идёт, камера отъезжает */
    const sea = $('.ch--map');
    if (sea) {
      lastP = 0; drawSea(0);
      const proxy = { p: 0 };
      gsap.to(proxy, {
        p: 1, ease: 'none', onUpdate: () => drawSea(proxy.p),
        scrollTrigger: { trigger: sea, start: 'top top', end: mob ? '+=170%' : '+=260%', pin: true, scrub: .6, anticipatePin: 1,
          // после пересчёта (догрузились блоки ниже, поворот экрана) карта встаёт в точку прокрутки, а не в начало пути
          onRefresh: (self) => { proxy.p = self.progress; drawSea(self.progress); } },
      });
      gsap.from('.map__foot, .map__count, .map__legend', { opacity: 0, y: 20, duration: 1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: sea, start: 'top 60%', once: true } });
    }

    /* 9. Досье: строки лота по одной, печать падает на лист */
    const lot = $('#lot');
    if (lot) {
      const ltl = gsap.timeline({ scrollTrigger: { trigger: lot, start: 'top 72%', once: true } });
      ltl.from('#lot-rows > div', { opacity: 0, x: -14, duration: .5, stagger: .07, ease: 'power3.out' })
        .from('.lot__total', { opacity: 0, duration: .5 }, '-=.1')
        .fromTo('#stamp', { opacity: 0, scale: 1.7, rotate: -34 }, { opacity: .92, scale: 1, rotate: -14, duration: .55, ease: 'back.out(1.4)' }, '+=.05')
        .to('.lot', { x: 2, y: 3, duration: .06, yoyo: true, repeat: 1 }, '<.45');
      gsap.from('.pays', { '--pl': 0, clipPath: 'inset(0 100% 0 0)', duration: 1.4, ease: 'power3.inOut', scrollTrigger: { trigger: '.pays', start: 'top 85%', once: true } });
    }

      ScrollTrigger.refresh();
    });

    // экраны с content-visibility меняют высоту, когда до них доходят — пересчитываем точки срабатывания
    let rt; const ro = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 250); });
    ro.observe($('#main'));

    return () => { ro.disconnect(); gsap.ticker.remove(raf); if (lenis) lenis.destroy(); window.__lenis = null; document.documentElement.classList.remove('js-motion'); };
  });
  };
  // сцены заводим после загрузки страницы: первый экран рисуется без ожидания скриптов
  if (document.readyState === 'complete') idle(start); else addEventListener('load', () => idle(start), { once: true });
})();
