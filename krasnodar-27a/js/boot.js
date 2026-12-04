/* Догрузка тяжёлого после первого экрана: карта (контуры суши), GSAP и сцены прокрутки.
   Первый экран, калькулятор, трекер и заявка работают и без этих файлов. */
(() => {
  const list = ['data/geo.js', 'js/map.js', 'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/SplitText.min.js', 'vendor/lenis.min.js', 'js/motion.js'];
  const add = (src) => new Promise((ok) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { console.warn('Не загрузилось:', src); ok(); }; document.head.appendChild(s); });
  const run = async () => {
    if (!window.__built) await new Promise((ok) => document.addEventListener('reis:built', ok, { once: true }));
    for (const src of list) await add(src); // по порядку: map после geo, плагины после gsap
    document.dispatchEvent(new Event('reis:ready'));
  };
  const go = () => ('requestIdleCallback' in window ? requestIdleCallback(run, { timeout: 1200 }) : setTimeout(run, 200));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
})();
