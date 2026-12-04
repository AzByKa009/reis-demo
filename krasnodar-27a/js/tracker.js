/* Трекер «Где моя машина».
   Источник данных — SITE.tracker.source:
   'demo'  — массив SITE.tracker.demo (даты — смещения в днях от сегодня);
   'sheet' — опубликованная Google Таблица: Файл → Поделиться → Опубликовать в интернете (CSV).
             Колонки и пример строки — PERSONALIZE.md, шаг 7. Менеджер меняет дату этапа — страница обновляется.
   Боевая версия: в таблицу не писать ФИО и телефоны клиентов, номер договора делать неугадываемым. */
(() => {
  const S = window.SITE, U = window.U;
  if (!S || !U) return;
  const T = S.tracker;
  const CH = S.chapters;
  const country = (id) => S.countries.find((c) => c.id === id) || S.countries[0];

  /* ---------- адаптеры ---------- */
  const parseCSV = (txt) => {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < txt.length; i++) {
      const c = txt[i];
      if (q) { if (c === '"') { if (txt[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows;
  };
  const COLS = ['Номер', 'Машина', 'Год', 'Описание', 'Страна', 'VIN', 'Менеджер', 'Фото', 'Аукцион', 'Осмотр', 'Порт', 'Море', 'Таможня', 'Автовоз', 'Ключи', 'Заметки', 'Документы', 'Фото осмотра'];
  const fromSheetRow = (h, r) => {
    const g = (name) => (r[h.indexOf(name)] || '').trim();
    return {
      id: g('Номер'), car: g('Машина'), year: g('Год'), spec: g('Описание'), country: g('Страна') || S.countries[0].id,
      vin: g('VIN'), manager: g('Менеджер'), photo: g('Фото'),
      stages: COLS.slice(8, 15).map(g), notes: g('Заметки').split('|').map((s) => s.trim()),
      docs: g('Документы').split('|').filter(Boolean).map((d) => { const [n, st] = d.split(':'); return [n.trim(), Number(st) || 0]; }),
      photos: g('Фото осмотра').split('|').map((s) => s.trim()).filter(Boolean),
    };
  };
  const sources = {
    demo: async () => T.demo,
    sheet: async () => {
      const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(T.sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(T.sheetName)}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('sheet ' + res.status);
      const [h, ...rows] = parseCSV(await res.text());
      return rows.filter((r) => r.some(Boolean)).map((r) => fromSheetRow(h.map((x) => x.trim()), r));
    },
  };
  let cache = null;
  const load = () => cache || (cache = (sources[T.source] || sources.demo)().catch((e) => { console.warn('Трекер: таблица недоступна, показываю демо', e); return T.demo; }));

  /* ---------- номер договора: «тр 412», «TR-0412», «0412» → «ТР-0412» ---------- */
  const pre = (S.brand.contractPrefix || 'ТР').toUpperCase();
  const normId = (v) => {
    let s = String(v || '').toUpperCase().replace(/\s+/g, '').replace(/^TR/, 'ТР').replace(/^N|^№/, '');
    const m = s.match(/(\d+)$/); if (!m) return s;
    const digits = m[1].padStart(4, '0');
    return pre + '-' + digits;
  };

  /* ---------- состояние договора на сегодня ---------- */
  const LIVE = {
    auction: 'выкупается на аукционе', inspect: 'на осмотре у продавца', port: 'грузится в порту {port}', sea: 'идёт Японским морем',
    customs: 'на таможне во Владивостоке', truck: 'на автовозе, едет {city.to}', keys: 'ждёт вас {city.in}',
  };
  const state = (c) => {
    const now = U.today();
    const dates = c.stages.map(U.toDate);
    let cur = -1; dates.forEach((d, i) => { if (d && d <= now) cur = i; });
    const ctry = country(c.country);
    const frac = (i) => { const a = dates[i], b = dates[i + 1]; if (!a || !b) return 0; return Math.max(0, Math.min(1, (now - a) / (b - a))); };
    const sea = cur < 3 ? 0 : cur === 3 ? frac(3) : 1;
    const land = cur < 5 ? 0 : cur === 5 ? frac(5) : 1;
    const next = cur + 1 < 7 ? cur + 1 : null;
    const inDays = next != null && dates[next] ? Math.max(0, U.daysBetween(now, dates[next])) : 0;
    const extra = { port: ctry.port.name };
    const live = cur >= 0 ? U.fill(LIVE[CH[cur].id], extra) : 'договор подписан, ищем лот';
    const done = cur >= 6;
    const part = st0 => (st0 === 3 ? sea : st0 === 5 ? land : 0.5);
    const pct = done ? 100 : cur < 0 ? 4 : Math.round(((cur + part(cur)) / 7) * 100);
    return { dates, cur, next, inDays, sea, land, live, done, ctry, pct, eta: dates[6] };
  };
  const statusLine = (c, st) => {
    if (st.done) return `Этап 7 из 7 · выдана ${U.dWords(st.dates[6])}`;
    const n = Math.max(st.cur, 0);
    const now = st.cur >= 0 ? CH[st.cur].title.toLowerCase() : 'договор';
    const nx = st.next != null ? CH[st.next].title.toLowerCase() : '';
    return `Этап ${n + 1} из 7 · ${now}` + (nx ? `, ${nx} ${st.inDays === 0 ? 'сегодня' : 'через ' + U.days(st.inDays)}` : '');
  };

  /* ---------- карточка на первом экране ---------- */
  const heroCard = (c) => {
    const st = state(c);
    const $ = U.$;
    $('[data-k="tcardNo"]').textContent = 'Договор № ' + c.id;
    $('[data-k="tcardCar"]').textContent = `${c.car} · ${c.year}`;
    $('[data-k="tcardSt"]').textContent = U.nb(statusLine(c, st));
    $('#tcard-bar').parentNode.style.setProperty('--p', st.pct + '%');
    requestAnimationFrame(() => { $('#tcard-bar').style.width = st.pct + '%'; });
    const items = [];
    for (let i = Math.max(0, st.cur - 1); i <= Math.min(6, st.cur + 1) && items.length < 3; i++) {
      if (i < 0) continue;
      items.push(`<li><b>${U.dShort(st.dates[i])}</b>${U.tx(c.notes[i] || CH[i].title)}${i > st.cur ? ' · ожидается' : ''}</li>`);
    }
    $('#tcard-log').innerHTML = items.join('');
    const live = $('[data-k="heroLive"]');
    if (live) live.textContent = U.nb(`${c.car} · ${c.id} — сейчас ${st.live}`);
    // семь точек под заголовком
    U.$$('#hero-route li').forEach((li, i) => {
      li.classList.toggle('is-done', i < st.cur); li.classList.toggle('is-now', i === st.cur);
      if (i === st.cur) li.style.setProperty('--leg', Math.round((st.cur === 3 ? st.sea : 0.5) * 100) + '%');
    });
  };

  /* ---------- большой трекер ---------- */
  let appMap = null;
  const render = (c) => {
    Tracker.rendered = true;
    const st = state(c), body = U.$('#tr-body');
    const ctry = st.ctry;
    const kv = [['Договор', c.id], ['VIN', c.vin], ['Откуда', `${ctry.name}, ${ctry.port.name}`], ['Менеджер', c.manager], ['Обновлено', 'сегодня']].filter((r) => r[1]);
    const tl = CH.map((ch, i) => {
      const cls = i < st.cur || (st.done && i === 6) ? 'is-done' : i === st.cur ? 'is-now' : 'is-next';
      const when = st.dates[i] ? (i > st.cur ? '≈ ' : '') + U.dShort(st.dates[i]) : '—';
      return `<li class="${cls}"><span class="dot" aria-hidden="true"></span><b>${U.esc(ch.title)}</b><time>${when}</time><p>${U.tx(c.notes[i] || '')}</p></li>`;
    }).join('');
    const stageOf = (d) => d[1];
    const docs = (c.docs || []).map((d) => {
      const ok = st.cur >= stageOf(d);
      return `<li class="${ok ? 'ok' : 'wait'}">${U.docIcon}<span>${U.tx(d[0])}</span><span class="st">${ok ? 'готов' : 'будет'}</span></li>`;
    }).join('');
    const thumbs = (c.photos || []).slice(0, 4).map((p, i) => `<button type="button" data-view="${U.esc(U.big(p))}" aria-label="Открыть фото ${i + 1}">${U.img(p, `Фото осмотра ${i + 1}`, '120px')}</button>`).join('');
    const eta = st.done ? `<b>Выдана</b><span>${U.dWords(st.eta)}</span>` : `<b>${U.dWords(st.eta)}</b><span>${U.nb('ожидаемая дата выдачи (ETA)')}<br>${U.esc(S.city.in)}</span>`;
    body.innerHTML = `
      <div class="app__car">
        <div class="ph">${U.img(c.photo, `${c.car}, ${c.year}`, '(max-width: 899px) 100vw, 360px')}</div>
        <h3>${U.esc(c.car)} · ${U.esc(c.year)}</h3>
        <p class="spec">${U.tx(c.spec)}</p>
        <dl class="kv">${kv.map(([k, v]) => `<div><dt>${k}</dt><dd>${U.esc(v)}</dd></div>`).join('')}</dl>
      </div>
      <div class="app__tl">
        <p class="app__h"><span>${U.nb(statusLine(c, st))}</span></p>
        <ol class="tl">${tl}</ol>
      </div>
      <div class="app__side">
        <div class="app__map" id="tr-map" role="img" aria-label="${U.esc(`Маршрут: ${ctry.port.name} — Владивосток — ${S.city.name}`)}"></div>
        <div class="eta">${eta}</div>
        <div><p class="app__h"><span>Документы</span><span>${(c.docs || []).filter((d) => st.cur >= stageOf(d)).length} из ${(c.docs || []).length}</span></p><ul class="doclist">${docs}</ul></div>
        ${thumbs ? `<div><p class="app__h"><span>Фото с осмотра</span></p><div class="thumbs">${thumbs}</div></div>` : ''}
      </div>`;
    const mapEl = U.$('#tr-map');
    const draw = () => {
      if (!window.RouteMap || !window.GEO) { document.addEventListener('reis:ready', draw, { once: true }); return; }
      appMap = new RouteMap(mapEl, { sea: ctry.sea, land: S.land, port: ctry.port, city: S.city, seaLabels: false, labels: true, pad: 0.1 });
      // путь целиком, с запасом справа под подписи портов
      appMap.cam = appMap.camFor([...ctry.sea, ...S.land], 0, { x0: .1, x1: .74, y0: .14, y1: .86 });
      appMap.progress(st.sea, st.land);
    };
    // мини-карту рисуем, только когда трекер рядом с экраном
    if (!('IntersectionObserver' in window)) draw();
    else { const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); requestAnimationFrame(draw); } }, { rootMargin: '100% 0px' }); io.observe(mapEl); }
    U.$$('.chip', U.$('#tracker')).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === c.id)));
  };

  const Tracker = {
    normId, state,
    async initHero() {
      const list = await load();
      if (list[0]) { heroCard(list[0]); Tracker.lastHero = () => heroCard(list[0]); }
    },
    async init() {
      const list = await load();
      const first = list[0];
      if (first) { heroCard(first); Tracker.lastHero = () => heroCard(first); }
      // фишки с демо-номерами
      const chips = U.$('#tr-chips');
      if (chips) chips.innerHTML = `<span>${S.demo ? 'Демо-номера:' : 'Недавние:'}</span>` + list.slice(0, 3).map((c) => `<button type="button" class="chip" data-id="${U.esc(c.id)}" aria-pressed="false">${U.esc(c.id)}</button>`).join('');
      // большой трекер внизу страницы собираем, когда до него доходят (или сразу, если его уже показали по номеру)
      if (first) {
        const box = U.$('#tracker');
        const once = () => { if (!Tracker.cur || Tracker.cur === first.id) render(first); };
        if ('IntersectionObserver' in window && box) { const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); if (!Tracker.rendered) once(); } }, { rootMargin: '120% 0px' }); io.observe(box); }
        else once();
      }
      U.$('#tracker').addEventListener('click', (e) => {
        const b = e.target.closest('.chip'); if (b) { Tracker.show(b.dataset.id); return; }
        const v = e.target.closest('[data-view]'); if (v) Tracker.view(v.dataset.view, v.querySelector('img').alt);
      });
      U.$('#tr-form').addEventListener('submit', (e) => { e.preventDefault(); Tracker.show(U.$('#tr-input').value, { from: 'app' }); });
      U.$('#tcard-form').addEventListener('submit', (e) => { e.preventDefault(); Tracker.show(U.$('#tcard-input').value, { from: 'hero', scroll: true }); });
      let rt, rw = innerWidth; addEventListener('resize', () => { if (innerWidth === rw) return; rw = innerWidth; clearTimeout(rt); rt = setTimeout(() => { const c = list.find((x) => x.id === Tracker.cur) || first; if (c) render(c); }, 250); });
      Tracker.cur = first && first.id;
    },
    async show(raw, o = {}) {
      const list = await load();
      const id = normId(raw);
      const err = o.from === 'hero' ? U.$('#tcard-err') : U.$('#tr-err');
      const c = list.find((x) => normId(x.id) === id);
      if (!raw || !c) {
        err.textContent = U.nb(raw ? `Не нашли договор ${id}. ${S.demo ? 'В демо работают: ' + list.slice(0, 3).map((x) => x.id).join(', ') : 'Проверьте номер или напишите менеджеру.'}` : 'Введите номер договора, например ' + (list[0] ? list[0].id : pre + '-0412'));
        return;
      }
      U.$('#tcard-err').textContent = ''; U.$('#tr-err').textContent = '';
      U.$('#tr-input').value = c.id;
      Tracker.cur = c.id;
      U.goal('tracker_find');
      render(c);
      if (o.scroll) { const t = U.$('#tracker'); if (window.__lenis) window.__lenis.scrollTo(t, { offset: -76 }); else t.scrollIntoView({ behavior: U.reduced() ? 'auto' : 'smooth' }); }
    },
    view(src, alt) {
      const d = U.$('#viewer'); const im = d.querySelector('img'); im.src = src; im.alt = alt || '';
      d.showModal();
    },
  };
  window.Tracker = Tracker;
})();
