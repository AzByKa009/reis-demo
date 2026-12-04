/* Общие помощники: типографика, числа, даты, картинки. Тексты здесь не правят — они в config.js */
(() => {
  const U = {};
  U.$ = (s, r = document) => r.querySelector(s);
  U.$$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Неразрывные пробелы: после предлогов и коротких слов, перед тире, в числах и единицах — без висячих слов */
  const SHORT = /(^|[\s(«„>])([а-яёА-ЯЁ]{1,2}|для|без|под|над|при|про|что|как|или|это|все|вас|нас|вам|наш|его|над|где|так|уже)\s/g;
  U.nb = (t) => String(t ?? '')
    .replace(SHORT, '$1$2 ').replace(SHORT, '$1$2 ')
    .replace(/\s([—–])\s/g, ' $1 ')
    .replace(/(\d)\s(?=\d{3}(\D|$))/g, '$1 ')
    .replace(/(\d)\s(₽|%|дн|дня|дней|л\.|см|км|лет|года?|млн|тыс|фото|₩|¥|€)/g, '$1 $2')
    .replace(/(№|ТР-|п\.)\s/g, '$1 ');
  U.esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  U.tx = (t) => U.esc(U.nb(t));
  U.num = (v) => Number(String(v ?? '').replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
  U.int = (n) => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, ' ');
  U.rub = (n) => U.int(n) + ' ₽';
  U.plural = (n, one, few, many) => {
    const a = Math.abs(n) % 100, b = a % 10;
    return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
  };
  U.days = (n) => n + ' ' + U.plural(n, 'день', 'дня', 'дней');

  /* Даты трекера: число — смещение в днях от сегодня (демо), строка ДД.ММ.ГГГГ или ГГГГ-ММ-ДД — реальная дата */
  const DAY = 864e5;
  U.today = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
  U.toDate = (v) => {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return new Date(U.today().getTime() + v * DAY);
    const s = String(v).trim(); let m;
    if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) return new Date(+m[3], m[2] - 1, +m[1], 12);
    if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return new Date(+m[1], m[2] - 1, +m[3], 12);
    if (/^-?\d+$/.test(s)) return new Date(U.today().getTime() + Number(s) * DAY);
    return null;
  };
  const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  U.dShort = (d) => d ? String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') : '—';
  U.dWords = (d) => d ? d.getDate() + ' ' + MON[d.getMonth()] : '—';
  U.daysBetween = (a, b) => Math.round((b - a) / DAY);

  /* Картинки: base 'img/ch-port' → srcset по ширинам. Ширины по префиксу имени (см. tools/prep_photos.py) */
  const WIDTHS = [['hero-', [900, 1600, 2400]], ['ch-auction', [800, 1400, 1900]], ['ch-keys', [800, 1400, 2250]], ['ch-', [900, 1600, 2400]], ['insp-', [600, 1100]], ['car-', [600, 1200]]];
  U.widths = (base) => { const n = base.split('/').pop(); const w = WIDTHS.find(([p]) => n.startsWith(p)); return w ? w[1] : [600, 1200]; };
  U.img = (base, alt, sizes = '100vw', opts = {}) => {
    const ws = opts.widths || U.widths(base);
    const set = ws.map((w) => `${base}-${w}.webp ${w}w`).join(', ');
    const small = ws[0];
    return `<img src="${U.esc(base)}-${small}.webp" srcset="${U.esc(set)}" sizes="${sizes}" alt="${U.esc(alt || '')}" loading="${opts.eager ? 'eager' : 'lazy'}" decoding="async"${opts.pos ? ` style="object-position:${U.esc(opts.pos)}"` : ''}${opts.w ? ` width="${opts.w}" height="${opts.h}"` : ''}>`;
  };
  U.big = (base) => { const ws = U.widths(base); return `${base}-${ws[ws.length - 1]}.webp`; };

  /* Подстановки {city.in}, {from}, {days}, {port}, {seaDays} */
  U.fill = (t, extra = {}) => String(t ?? '').replace(/\{([\w.]+)\}/g, (m, k) => {
    if (k in extra) return extra[k];
    const v = k.split('.').reduce((o, p) => (o == null ? o : o[p]), window.SITE);
    return v == null ? m : v;
  });
  U.reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  U.goal = (name) => { try { if (window.ym && window.SITE.metrikaId) window.ym(window.SITE.metrikaId, 'reachGoal', name); } catch (e) { /* счётчика нет */ } };
  U.toast = (t) => { const el = U.$('#toast'); if (!el) return; el.textContent = t; el.classList.add('is-on'); clearTimeout(U.toast.t); U.toast.t = setTimeout(() => el.classList.remove('is-on'), 4200); };

  /* Иконка документа */
  U.docIcon = '<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M1 1h9l5 5v13H1z"/><path d="M10 1v5h5M4 10h8M4 13h8M4 16h5"/></svg>';
  window.U = U;
})();
