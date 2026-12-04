/* Карта маршрута: береговая линия Natural Earth (data/geo.js) + путь из config.js.
   Всё в пикселях контейнера; «камера» — один transform на слое карты, подписи — HTML поверх,
   поэтому шрифты не масштабируются при наезде. */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const K = Math.cos(45 * Math.PI / 180); // сжатие долготы для средних широт
  const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const SEAS = [['Жёлтое море', 35.6, 123.6], ['Японское море', 39.8, 133.6], ['Охотское море', 54.5, 146.5], ['Байкал', 53.6, 108.9]];

  class RouteMap {
    /* root — контейнер (position:relative); opt: { sea:[[lat,lon]], land:[[lat,lon,label]], port, city, labels:bool, seaLabels:bool, pad } */
    constructor(root, opt) { this.root = root; this.opt = opt; this.cam = { s: 1, tx: 0, ty: 0 }; this.build(); }

    pts() { const o = this.opt; return [...o.sea.map((p) => [p[0], p[1]]), ...o.land.map((p) => [p[0], p[1]])]; }
    raw(lat, lon) { return [lon * K, -lat]; }
    bbox(points) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      points.forEach(([la, lo]) => { const [x, y] = this.raw(la, lo); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      return { x0, y0, x1, y1 };
    }

    build() {
      const r = this.root; r.innerHTML = '';
      this.W = r.clientWidth || 800; this.H = r.clientHeight || 600;
      const pad = this.opt.pad ?? 0.12;
      const b = this.bbox(this.pts());
      const bw = (b.x1 - b.x0) * (1 + pad * 2), bh = (b.y1 - b.y0) * (1 + pad * 2);
      this.u = Math.min(this.W / bw, this.H / bh); // пикселей на градус
      const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      this.ox = this.W / 2 - cx * this.u; this.oy = this.H / 2 - cy * this.u;
      const P = (lat, lon) => { const [x, y] = this.raw(lat, lon); return [x * this.u + this.ox, y * this.u + this.oy]; };
      this.P = P;

      const svg = el('svg', { viewBox: `0 0 ${this.W} ${this.H}`, 'aria-hidden': 'true', preserveAspectRatio: 'none' }, r);
      const g = this.g = el('g', { class: 'map__cam' }, svg);
      // видимая область в градусах (с запасом под отъезд камеры)
      const lon0 = (-this.ox / this.u) / K - 25, lon1 = ((this.W - this.ox) / this.u) / K + 25;
      const lat1 = (this.oy / this.u) + 15, lat0 = -((this.H - this.oy) / this.u) - 15;
      const q = window.GEO ? GEO.q : 20;
      const ring = (arr) => { let d = ''; for (let i = 0; i < arr.length; i += 2) { const [x, y] = P(arr[i + 1] / q, arr[i] / q); d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return d + 'Z'; };
      // сетка координат
      let gd = '';
      for (let lo = Math.ceil(lon0 / 5) * 5; lo <= lon1; lo += 5) { const [x] = P(0, lo); gd += `M${x.toFixed(1)} -4000V8000`; }
      for (let la = Math.ceil(lat0 / 5) * 5; la <= lat1; la += 5) { const [, y] = P(la, 0); gd += `M-8000 ${y.toFixed(1)}H16000`; }
      el('path', { d: gd, class: 'm-grat' }, g);
      if (window.GEO) {
        el('path', { d: GEO.land.map(ring).join(''), class: 'm-land' }, g);
        el('path', { d: GEO.lakes.map(ring).join(''), class: 'm-lake' }, g);
      }
      const line = (pts) => pts.map(([la, lo], i) => { const [x, y] = P(la, lo); return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }).join('');
      const all = [...this.opt.sea, ...this.opt.land.slice(1)];
      el('path', { d: line(all), class: 'm-route-ghost' }, g);
      this.seaPath = el('path', { d: line(this.opt.sea), class: 'm-route', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, g);
      this.landPath = el('path', { d: line(this.opt.land), class: 'm-route m-route--land', pathLength: 1, 'stroke-dasharray': '1 1', 'stroke-dashoffset': 1 }, g);
      this.seaLen = this.seaPath.getTotalLength(); this.landLen = this.landPath.getTotalLength();

      // HTML-слой подписей
      const ov = this.ov = document.createElement('div'); ov.className = 'map__ov'; r.appendChild(ov);
      this.marks = [];
      const mark = (lat, lon, html, cls) => { const m = document.createElement('div'); m.className = 'mk ' + (cls || ''); m.innerHTML = html; ov.appendChild(m); const [x, y] = P(lat, lon); this.marks.push({ m, x, y }); return m; };
      if (this.opt.seaLabels !== false) SEAS.forEach(([n, la, lo]) => mark(la, lo, `<span>${n}</span>`, 'mk--sea'));
      if (this.opt.labels !== false) {
        const o = this.opt;
        mark(o.port.lat, o.port.lon, `<i></i><span>${U.esc(o.port.name)}</span>`, 'mk--port');
        o.land.forEach((p, i) => { if (p[2] && i > 0) mark(p[0], p[1], `<i></i><span>${U.esc(p[2])}</span>`, 'mk--town'); });
        mark(o.land[0][0], o.land[0][1], `<i></i><span>${U.esc(o.land[0][2] || 'Владивосток')}</span>`, 'mk--hub');
        this.cityMark = mark(o.city.lat, o.city.lon, `<i></i><span>${U.esc(o.city.name)}</span>`, 'mk--city');
      }
      this.ship = mark(this.opt.sea[0][0], this.opt.sea[0][1], '<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.5" class="halo"/><path d="M-5.5 -4 L6.5 0 L-5.5 4 Z"/></svg>', 'mk--ship');
      this.shipM = this.marks[this.marks.length - 1];
      this.apply();
    }

    /* камера на набор точек [[lat,lon]]; fit<1 — с запасом */
    /* box — доля экрана, куда вписать точки: { x0, y0, x1, y1 } (по умолчанию центр с полями fit) */
    camFor(points, fit = 0.8, box) {
      const b = this.bbox(points);
      const x0 = b.x0 * this.u + this.ox, x1 = b.x1 * this.u + this.ox, y0 = b.y0 * this.u + this.oy, y1 = b.y1 * this.u + this.oy;
      const B = box || { x0: (1 - fit) / 2, x1: (1 + fit) / 2, y0: (1 - fit) / 2, y1: (1 + fit) / 2 };
      const bw = this.W * (B.x1 - B.x0), bh = this.H * (B.y1 - B.y0);
      const s = Math.min(bw / Math.max(x1 - x0, 1), bh / Math.max(y1 - y0, 1));
      return { s, tx: this.W * (B.x0 + B.x1) / 2 - s * (x0 + x1) / 2, ty: this.H * (B.y0 + B.y1) / 2 - s * (y0 + y1) / 2 };
    }
    apply(c = this.cam) {
      this.cam = c;
      this.g.style.transform = `matrix(${c.s},0,0,${c.s},${c.tx},${c.ty})`;
      this.g.style.setProperty('--k', (1 / c.s).toFixed(4));
      for (const k of this.marks) k.m.style.transform = `translate(${(c.s * k.x + c.tx).toFixed(1)}px,${(c.s * k.y + c.ty).toFixed(1)}px)`;
    }
    /* p — доля пройденного моря 0..1, q — доля суши 0..1 */
    progress(p, q = 0) {
      this.seaPath.setAttribute('stroke-dashoffset', 1 - p);
      this.landPath.setAttribute('stroke-dashoffset', 1 - q);
      let pt, pt2;
      if (q > 0) { pt = this.landPath.getPointAtLength(Math.min(q, .999) * this.landLen); pt2 = this.landPath.getPointAtLength(Math.min(q + .01, 1) * this.landLen); }
      else { pt = this.seaPath.getPointAtLength(Math.min(p, .999) * this.seaLen); pt2 = this.seaPath.getPointAtLength(Math.min(p + .01, 1) * this.seaLen); }
      this.shipM.x = pt.x; this.shipM.y = pt.y;
      this.shipAngle = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
      this.ship.style.setProperty('--a', this.shipAngle.toFixed(1) + 'deg');
      this.apply();
    }
  }
  window.RouteMap = RouteMap;
})();
