/* Сборка страницы из SITE (js/config.js). Разметку и тексты здесь не правят. */
(() => {
  const S = window.SITE, U = window.U;
  if (!S || !U) return;
  const { $, $$, tx, esc, nb } = U;
  const root = document.documentElement;
  root.classList.add('js');

  /* тема */
  const th = S.theme || {};
  if (th.accent) root.style.setProperty('--accent', th.accent);
  if (th.accentInk) root.style.setProperty('--accent-ink', th.accentInk);
  if (th.sea) root.style.setProperty('--sea', th.sea);
  if (th.stamp) root.style.setProperty('--stamp', th.stamp);

  /* шапка, SEO */
  document.title = S.seo.title;
  $('meta[name="description"]').content = S.seo.description;
  const logo = S.brand.logoImg ? `<img src="${esc(S.brand.logoImg)}" alt="${esc(S.brand.name)}">` : esc(S.brand.name);
  $$('[data-bind="logo"]').forEach((e) => { e.innerHTML = logo; });
  $$('[data-bind="logoText"]').forEach((e) => { e.textContent = S.brand.name; });
  $$('[data-bind="phone"]').forEach((e) => { e.textContent = S.contacts.phone; e.href = 'tel:' + S.contacts.phoneHref; });
  $$('[data-bind="channelLink"]').forEach((e) => { if (S.contacts.channel) e.href = S.contacts.channel; else e.remove(); });
  if (!S.demo) $$('[data-demo]').forEach((e) => e.remove());
  const set = (k, html) => $$(`[data-k="${k}"]`).forEach((e) => { e.innerHTML = html; });

  /* ---------- расстояния ---------- */
  const hav = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r; const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const pathKm = (pts, k = 1) => Math.round(pts.reduce((s, p, i) => (i ? s + hav(pts[i - 1], p) : 0), 0) * k / 10) * 10;
  const landKm = pathKm(S.land, 1.12); // дороги длиннее прямой
  const coord = (lat, lon) => { const f = (v) => `${Math.floor(Math.abs(v))}°${String(Math.round((Math.abs(v) % 1) * 60)).padStart(2, '0')}′`; return `${f(lat)} С.Ш. · ${f(lon)} В.Д.`; };

  /* ---------- первый экран ---------- */
  let ctry = S.countries[0];
  const heroText = () => {
    const t = U.fill(S.hero.title, { from: ctry.from, days: U.days(ctry.days) });
    const cap = t.charAt(0).toUpperCase() + t.slice(1);
    const m = cap.match(/^(.*?)\s(за\s.*)$/i);
    const dm = (s) => esc(s).replace(/(\d+\s\S+)$/, '<em>$1</em>').replace(/ /g, ' ');
    set('heroTitle', m ? `<span class="ln">${esc(m[1])}</span><span class="ln">${dm(m[2])}</span>` : esc(cap));
    set('coordA', `${coord(ctry.port.lat, ctry.port.lon)} — ${esc(ctry.port.name)}`);
    set('coordMid', `${esc(S.brand.contractPrefix)}-рейс · ${U.int(pathKm(ctry.sea, 1.05))} км морем · ${U.int(landKm)} км автовозом`);
    const v = S.land[0];
    set('coordB', `${coord(S.city.lat, S.city.lon)} — ${esc(S.city.name)}`);
    const subs = [ctry.auction, 'фото, видео, VIN', ctry.port.name, ctry.seaDays, v[2] || 'Владивосток', 'до города', S.city.name];
    $('#hero-route').innerHTML = S.chapters.map((c, i) => `<li><b>${esc(c.title)}</b>${tx(subs[i])}</li>`).join('');
    if (window.Tracker && Tracker.lastHero) Tracker.lastHero();
  };
  set('heroSub', tx(S.hero.subtitle));
  set('heroLead', tx(U.fill(S.hero.lead)));
  set('heroCta', tx(S.hero.cta));
  const hi = $('#hero-img'); hi.alt = S.hero.image.alt; if (S.hero.image.pos) hi.style.objectPosition = S.hero.image.pos;
  const cs = $('#country-switch');
  cs.innerHTML = S.countries.map((c, i) => `<label><input type="radio" name="hero-country" value="${c.id}"${i ? '' : ' checked'}><span>${esc(c.name)}</span></label>`).join('');
  cs.addEventListener('change', (e) => {
    ctry = S.countries.find((c) => c.id === e.target.value) || ctry;
    heroText(); U.goal('hero_country');
    document.dispatchEvent(new CustomEvent('country', { detail: ctry }));
  });
  heroText();

  if (window.Tracker && Tracker.initHero) Tracker.initHero();

  // всё ниже первого экрана собираем после первого кадра: телефон сначала рисует героя
  const rest = () => {
  performance.mark('rest-start');
  /* ---------- главы ---------- */
  const ex = () => ({ port: ctry.port.name, seaDays: ctry.seaDays });
  const head = (ch, i) => `<header class="ch__head"><p class="ch__log"><span class="n">${i + 1}/7</span><span>${tx(U.fill(ch.day, ex()))}</span><span>${tx(U.fill(ch.place, ex()))}</span></p><h2 class="ch__title" id="t-${ch.id}" data-split>${esc(ch.title)}</h2></header>`;
  const lead = (ch) => `<p class="ch__lead">${tx(U.fill(ch.lead, ex()))}</p>`;
  const gets = (ch) => ch.gets ? `<ul class="gets">${ch.gets.map((g) => `<li>${tx(g)}</li>`).join('')}</ul>` : '';
  const PAYT = ['Задаток', 'Платёж 1', 'Платёж 2', 'Платёж 3', 'Расчёт'];
  const PAYL = ['после договора', 'по инвойсу', 'по коносаменту', 'по квитанции ФТС', 'после акта выдачи'];
  const pay = (ch) => ch.pay ? `<div class="pay"><b>${PAYT[ch.pay.n]}</b><span>${PAYL[ch.pay.n]}</span><p>${tx(ch.pay.text)}</p></div>` : '';
  const media = (ch, cls, sizes) => `<div class="ch__media ph ${cls || ''}">${U.img(ch.image.src, ch.image.alt, sizes, { pos: ch.image.pos })}</div>`;
  const node = '<i class="ch__node" aria-hidden="true"></i>';
  const seaKm = pathKm(ctry.sea, 1.05);

  const tpl = {
    auction: (ch, i) => `<section class="ch ch--split" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}
      <div class="wrap">${media(ch, 'reveal-clip', '(max-width: 899px) 100vw, 58vw')}${head(ch, i)}<div class="ch__body">${lead(ch)}${gets(ch)}${pay(ch)}</div></div>
      <div class="wrap calc" id="calc"></div></section>`,
    inspect: (ch, i) => `<section class="ch ch--sheet" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}
      <div class="wrap">${head(ch, i)}<div class="ch__aside">${lead(ch)}${pay(ch)}</div>
      <div class="sheet"><p class="sheet__vin"><span>Осмотр · ${esc(S.tracker.demo[0].car)} ${esc(S.tracker.demo[0].year)}</span><span>VIN <b>${esc(S.tracker.demo[0].vin)}</b></span><span>${tx(ch.gets.join(' · '))}</span></p>
      ${ch.frames.map((f, k) => `<button type="button" class="frame ph" data-view="${esc(U.big(f.src))}" >${U.img(f.src, f.alt, k === 0 ? '(max-width: 899px) 100vw, 58vw' : '(max-width: 899px) 50vw, 30vw')}<span class="tag">${String(k + 1).padStart(2, '0')} · ${esc(f.label)}</span><span class="sr">открыть фото</span></button>`).join('')}</div></div></section>`,
    port: (ch, i) => `<section class="ch ch--bleed" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}${media(ch, 'js-scale', '100vw')}
      <div class="wrap"><div>${head(ch, i)}${lead(ch)}</div><ul class="notes">${ch.gets.map((g) => `<li><b>Получаете</b>${tx(g)}</li>`).join('')}${ch.pay ? `<li><b>${PAYT[ch.pay.n]} · ${PAYL[ch.pay.n]}</b>${tx(ch.pay.text)}</li>` : ''}</ul></div></section>`,
    sea: (ch, i) => `<section class="ch ch--map" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}
      <div class="map" id="sea-map" role="img" aria-label="${esc(`Карта: путь морем из порта ${ctry.port.name} во Владивосток и дальше автовозом ${S.city.to}`)}"></div>
      <div class="map__hud"><div class="map__head">${head(ch, i)}</div>
        <div class="map__count" aria-live="off"><div><b id="cnt-day">${Math.round(ctry.days * .3)}</b><span>день пути</span></div><div><b id="cnt-km">0</b><span>км пройдено</span></div></div>
        <div class="map__foot">${lead(ch)}<p class="ch__lead map__then">${tx(`Дальше таможня во Владивостоке и автовоз ${S.city.to}: ${U.int(landKm)} км по трассе.`)}</p></div>
        <div class="map__legend"><span><i></i>море, ${tx(ctry.seaDays)}</span><span><i class="l"></i>автовоз, ${U.int(landKm)}&nbsp;км</span><span><i class="g"></i>весь путь</span></div></div></section>`,
    customs: (ch, i) => `<section class="ch ch--editorial" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}
      <div class="wrap">${head(ch, i)}<div class="ch__body">${lead(ch)}<ul class="docs">${ch.gets.map((g) => `<li>${U.docIcon}<span>${tx(g)}</span></li>`).join('')}</ul>${pay(ch)}</div>${media(ch, 'reveal-clip--r', '(max-width: 899px) 100vw, 48vw')}</div></section>`,
    truck: (ch, i) => `<section class="ch ch--letter" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}
      <div class="wrap">${head(ch, i)}<div class="ch__body">${lead(ch)}${gets(ch)}</div></div>
      ${media(ch, 'js-letter', '100vw')}<p class="ch__under wrap"><span>${tx(`${S.land[0][2]} → ${S.city.name}`)}</span><span>${tx(`≈ ${U.int(landKm)} км по трассе`)}</span><span>${tx(U.fill(ch.day))}</span></p></section>`,
    keys: (ch, i) => `<section class="ch ch--keys" id="ch-${ch.id}" aria-labelledby="t-${ch.id}">${node}
      <div class="wrap">${media(ch, 'reveal-clip', '(max-width: 899px) 100vw, 32vw')}${head(ch, i)}<div class="ch__body">${lead(ch)}${gets(ch)}${pay(ch)}</div>
      <section class="app" id="tracker" aria-labelledby="tr-h">
        <div class="app__bar"><div><h2 id="tr-h">Где моя машина</h2><p>${tx(S.tracker.hint)}</p></div>
          <form class="app__find" id="tr-form" novalidate><label class="sr" for="tr-input">Номер договора</label><input id="tr-input" autocomplete="off" spellcheck="false" placeholder="${esc(S.brand.contractPrefix)}-0412"><button class="btn btn--accent" type="submit">Показать</button></form>
          <div class="app__chips" id="tr-chips"></div><p class="app__err" id="tr-err" role="status" aria-live="polite"></p></div>
        <div class="app__body" id="tr-body"></div>
      </section></div></section>`,
  };
  $('#chapters').innerHTML = S.chapters.map((ch, i) => (tpl[ch.id] || tpl.customs)(ch, i)).join('');
  window.__km = { sea: seaKm, land: landKm };

  /* ---------- досье ---------- */
  const D = S.dossier, L = S.legal, K = S.contacts;
  const tparts = D.title.split(/(?<=\.)\s+/);
  set('dossierTitle', tparts.map((p) => `<span class="ln">${tx(p)}</span>`).join(''));
  set('dossierLead', tx(D.lead));
  set('caseNo', `<span>Дело <b>№ ${esc(S.tracker.demo[0].id.replace(/\D/g, ''))}</b></span><span>${S.countries.map((c) => esc(c.name)).join(' · ')}</span><span>${esc(S.city.name)}</span>`);
  set('lotId', esc(D.lot.id)); set('lotCar', esc(D.lot.car));
  set('stampInn', 'ИНН ' + esc(L.inn));
  const li = $('#lot-img'); li.src = D.lot.photo + '-600.webp'; li.srcset = `${D.lot.photo}-600.webp 600w, ${D.lot.photo}-1200.webp 1200w`; li.sizes = '(max-width: 899px) 100vw, 40vw'; li.alt = D.lot.car;
  $('#lot-rows').innerHTML = D.lot.rows.map(([k, v], i) => `<div><dt>${tx(k)}</dt><dd>${i ? '+ ' : ''}${U.rub(v)}</dd></div>`).join('');
  $('#lot-total').textContent = U.rub(D.lot.rows.reduce((s, r) => s + r[1], 0));
  $('#pays').innerHTML = D.payments.map((p) => `<li><span class="doc">${U.docIcon}${esc(p.doc)}</span><b>${tx(p.what)}</b><span class="amt">${tx(p.amount)}</span><small>${tx(p.note)}</small></li>`).join('');
  $('#dossier-points').innerHTML = D.points.map((p) => `<li>${tx(p)}</li>`).join('');
  const cl = $('#contract-link'); cl.href = L.contractUrl; if (/\.pdf$/i.test(L.contractUrl)) cl.target = '_blank';
  $('#req-rows').innerHTML = [['Компания', S.brand.legalName], ['ИНН', L.inn], ['КПП', L.kpp], ['ОГРН', L.ogrn], ['Адрес', L.address], ['Банк', L.bank], ['Счёт', L.account], ['БИК', L.bik], ['Работаем с', L.since + ' года']]
    .filter((r) => r[1]).map(([k, v]) => `<div><dt>${tx(k)}</dt><dd>${tx(v)}</dd></div>`).join('');
  $('#egrul-link').href = L.egrulUrl;
  $('#copy-inn').addEventListener('click', async () => { try { await navigator.clipboard.writeText(L.inn); U.toast('ИНН скопирован: ' + L.inn); } catch (e) { U.toast('ИНН: ' + L.inn); } U.goal('copy_inn'); });

  /* ---------- выдачи ---------- */
  const cname = (id) => (S.countries.find((c) => c.id === id) || {}).from || '';
  $('#deliv-list').innerHTML = S.deliveries.map((d, i) => {
    const meta = `<p class="dv__meta"><b>${esc(d.city)}</b><span>${esc(cname(d.from))}</span><span>${U.days(d.days)}</span><span>${U.rub(d.price)} под ключ</span></p>`;
    const text = `${meta}<h3>${esc(d.car)} · ${d.year}</h3><blockquote>${tx(d.quote)}</blockquote><p class="dv__who">${esc(d.name)}${S.demo ? ' · пример отзыва' : ''}</p>`;
    const ph = `<div class="ph">${U.img(d.img, `${d.car}, ${d.year}`, i ? '(max-width: 899px) 100vw, 50vw' : '(max-width: 899px) 100vw, 66vw')}</div>`;
    return i === 0 ? `<article class="dv dv--lead">${ph}<div class="dv__text">${text}</div></article>` : `<article class="dv">${ph}${text}</article>`;
  }).join('');

  /* ---------- вопросы ---------- */
  $('#faq-list').innerHTML = S.faq.map((f) => `<details><summary>${tx(f.q)}<i aria-hidden="true"></i></summary><p>${tx(f.a)}</p></details>`).join('');

  /* ---------- заявка и контакты ---------- */
  set('leadTitle', tx(S.lead.title)); set('leadText', tx(S.lead.text));
  const C = [['Телефон', K.phone, 'tel:' + K.phoneHref, 'click_phone']];
  if (K.whatsapp) C.push(['WhatsApp', K.phone, `https://wa.me/${K.whatsapp}`, 'click_whatsapp']);
  if (K.telegram) C.push(['Telegram', '@' + K.telegram, `https://t.me/${K.telegram}`, 'click_telegram']);
  if (K.max) C.push(['MAX', 'чат в MAX', K.max, 'click_max']);
  C.push(['Офис', `${K.office}, ${K.hours}`, K.mapUrl, '']);
  $('#lead-contacts').innerHTML = C.map(([k, v, h, g]) => `<li><span>${k}</span>${h ? `<a href="${esc(h)}"${h.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}${g ? ` data-goal="${g}"` : ''}>${tx(v)}</a>` : `<p>${tx(v)}</p>`}</li>`).join('');
  set('footAbout', tx(`Привозим машины из Кореи, Китая и Японии ${S.city.to} с ${L.since} года. Договор, три платежа по документам, трекер для каждого клиента.`));
  $('#foot-req').innerHTML = [['Компания', S.brand.legalName], ['ИНН', L.inn], ['ОГРН', L.ogrn], ['Офис', K.office], ['Почта', K.email], ['Часы', K.hours]]
    .map(([k, v]) => `<dt>${k}</dt><dd>${tx(v)}</dd>`).join('');
  set('credits', tx(S.credits));

  /* ---------- просмотр фото ---------- */
  const viewer = $('#viewer');
  document.addEventListener('click', (e) => {
    const v = e.target.closest('.frame[data-view]'); if (v) { const im = viewer.querySelector('img'); im.src = v.dataset.view; im.alt = v.querySelector('img').alt; viewer.showModal(); }
  });
  viewer.addEventListener('click', (e) => { if (e.target === viewer || e.target.closest('.viewer__x')) viewer.close(); });

  /* ---------- цели Метрики по кликам ---------- */
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-goal]'); if (g) U.goal(g.dataset.goal); });

  /* ---------- шапка ---------- */
  const top = $('#top');
  const io = new IntersectionObserver(([en]) => top.classList.toggle('is-solid', !en.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
  const sentinel = document.createElement('div'); sentinel.style.cssText = 'position:absolute;top:0;height:120px;width:1px;pointer-events:none';
  document.body.prepend(sentinel); io.observe(sentinel);

  /* ---------- куки и Метрика (только после согласия) ---------- */
  const ck = $('#cookie');
  const loadMetrika = () => {
    if (!S.metrikaId || window.ym) return;
    (function (m, e, t, r, i, k, a) { m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); }; m[i].l = 1 * new Date(); k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a); })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(S.metrikaId, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  };
  let choice = null; try { choice = localStorage.getItem('cookie-choice'); } catch (e) { /* приватный режим */ }
  if (choice === 'all') loadMetrika();
  // баннер не закрывает первый экран: появляется после первой прокрутки или через 12 секунд
  if (!choice) { const show = () => { ck.hidden = false; removeEventListener('scroll', onSc); clearTimeout(tm); }; const onSc = () => { if (scrollY > 280) show(); }; addEventListener('scroll', onSc, { passive: true }); const tm = setTimeout(show, 12000); }
  ck.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cookie]'); if (!b) return;
    try { localStorage.setItem('cookie-choice', b.dataset.cookie); } catch (err) { /* ничего */ }
    ck.hidden = true; if (b.dataset.cookie === 'all') loadMetrika();
  });
  $('#cookie-open').addEventListener('click', () => { ck.hidden = false; });

  window.__ctry = () => ctry;
  if (window.Tracker) Tracker.init();
  window.__built = true;
  document.dispatchEvent(new Event('reis:built'));
  // ссылка с якорем (например, из образца договора на #dossier): глава появилась только сейчас
  if (location.hash.length > 1) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) t.scrollIntoView(); }
  };
  requestAnimationFrame(() => setTimeout(rest, 0));
})();
