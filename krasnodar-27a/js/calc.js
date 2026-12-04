/* Калькулятор «под ключ». Ставки и курсы — SITE.calc в config.js. Формулы упрощены для физлица. */
const initCalc = () => {
  const S = window.SITE, U = window.U;
  const box = U && U.$('#calc');
  if (!S || !box) return;
  const C = S.calc, { esc, tx } = U;
  const AGES = [['u3', 'до 3 лет'], ['3to5', '3–5 лет'], ['o5', 'старше 5']];
  box.innerHTML = `<div class="calc__grid">
    <div class="calc__intro"><h3 class="calc__h" id="calc-h">Сколько выйдет под ключ</h3><p>${tx('Введите цену лота и параметры машины. Каждая строка расчёта — отдельный платёж или сбор, без «прочих расходов».')}</p></div>
    <form class="calc__form" id="calc-form" aria-labelledby="calc-h" novalidate>
      <fieldset><legend>Страна</legend><div class="seg" id="calc-country">${S.countries.map((c, i) => `<label><input type="radio" name="country" value="${c.id}"${i ? '' : ' checked'}><span>${esc(c.name)}</span></label>`).join('')}</div></fieldset>
      <label class="f"><span>Цена на площадке</span><span class="inp"><input id="calc-price" inputmode="numeric" autocomplete="off"><i id="calc-cur"></i></span></label>
      <fieldset><legend>Возраст машины</legend><div class="seg">${AGES.map(([v, t]) => `<label><input type="radio" name="age" value="${v}"${v === C.defaults.age ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>
      <div class="calc__pair">
        <label class="f"><span>Объём, см³</span><span class="inp"><input id="calc-cc" inputmode="numeric" autocomplete="off" value="${U.int(C.defaults.cc)}"></span></label>
        <label class="f"><span>Мощность, л. с.</span><span class="inp"><input id="calc-hp" inputmode="numeric" autocomplete="off" value="${C.defaults.hp}"></span></label>
      </div>
    </form>
    <div class="calc__out" aria-live="polite">
      <h3><span>Расчёт ${esc(S.city.to)}</span><span>курс на ${esc(C.ratesDate)}</span></h3>
      <dl class="rows" id="calc-rows"></dl>
      <div class="total"><span>Итого<br>под ключ</span><b id="calc-total">—</b></div>
      <p class="calc__note" id="calc-note"></p>
      <a class="btn btn--accent btn--wide" href="#lead" id="calc-send" data-goal="calc_send">Отправить расчёт менеджеру <span aria-hidden="true">→</span></a>
    </div></div>`;

  const $ = (s) => box.querySelector(s);
  const priceEl = $('#calc-price'), ccEl = $('#calc-cc'), hpEl = $('#calc-hp');
  const country = () => S.countries.find((c) => c.id === (box.querySelector('input[name="country"]:checked') || {}).value) || S.countries[0];
  const band = (list, v) => list.find((b) => v <= b.upTo) || list[list.length - 1];
  const setPrice = (c) => { priceEl.value = U.int(c.example); };
  setPrice(country());
  let shown = 0, last = null, touched = false;

  function calculate() {
    const c = country();
    const price = U.num(priceEl.value), cc = U.num(ccEl.value), hp = U.num(hpEl.value);
    const age = (box.querySelector('input[name="age"]:checked') || {}).value || '3to5';
    const rate = C.rates[c.currency], eur = C.rates.EUR;
    const valueRub = price * rate, valueEur = valueRub / eur;
    let duty;
    if (age === 'u3') { const b = band(C.dutyUnder3, valueEur); duty = Math.max(valueEur * b.pct / 100, cc * b.minPerCc) * eur; }
    else { const b = band(C.dutyByCc, cc); duty = cc * (age === '3to5' ? b.age3to5 : b.over5) * eur; }
    const high = hp > C.util.powerLimit;
    const util = high ? null : age === 'u3' ? C.util.under3 : C.util.over3;
    const fee = band(C.customsFee, valueRub).fee;
    const rows = [
      ['Машина', `${U.int(price)} ${c.symbol} × ${rate} ₽ + ${C.bankFeePct}% за перевод`, valueRub * (1 + C.bankFeePct / 100)],
      ['Пошлина', age === 'u3' ? 'до 3 лет: процент от цены, не меньше ставки за см³' : `${age === '3to5' ? '3–5 лет' : 'старше 5 лет'}: по объёму двигателя`, duty],
      ['Утильсбор', high ? `мощнее ${C.util.powerLimit} л. с.: по шкале, посчитает менеджер` : 'льготный, для личного пользования', util],
      ['Таможенное оформление', 'сбор по таможенной стоимости', fee],
      ['Доставка', `${c.port.name} → Владивосток → ${S.city.name}`, c.delivery],
      ['Брокер, СВХ, СБКТС, ЭПТС', 'документы для постановки на учёт', C.brokerFee],
      ['Наша работа', 'после акта выдачи', C.companyFee],
    ];
    const total = rows.reduce((s, r) => s + (r[2] || 0), 0);
    $('#calc-rows').innerHTML = rows.map(([t, sub, v]) => `<div><dt>${tx(t)}<small>${tx(sub)}</small></dt><dd>${v == null ? 'отдельно' : U.rub(v)}</dd></div>`).join('');
    $('#calc-cur').textContent = c.symbol + ' · ' + c.unit;
    $('#calc-note').textContent = U.nb(`${C.note} Срок ${c.from} — около ${U.days(c.days)}.`);
    const text = price ? U.rub(total) + (high ? ' + утильсбор' : '') : '—';
    tween(price ? total : 0, text);
    last = price ? { country: c.name, price: `${U.int(price)} ${c.symbol}`, age: AGES.find((a) => a[0] === age)[1], cc: U.int(cc), hp, total: text } : null;
    window.__calc = last;
  }
  function tween(v, text) {
    const el = $('#calc-total');
    if (window.gsap && !U.reduced() && v && shown) {
      const o = { v: shown };
      gsap.to(o, { v, duration: 0.6, ease: 'power3.out', overwrite: true, onUpdate: () => { el.textContent = U.rub(o.v); }, onComplete: () => { el.textContent = text; } });
    } else el.textContent = text;
    shown = v;
  }
  box.addEventListener('input', (e) => {
    if (!touched) { touched = true; U.goal('calc_use'); }
    if (e.target.name === 'country') setPrice(country());
    calculate();
  });
  [priceEl, ccEl, hpEl].forEach((el) => el.addEventListener('blur', () => { const n = U.num(el.value); el.value = n ? (el === hpEl ? String(n) : U.int(n)) : ''; }));
  document.addEventListener('country', (e) => {
    const r = box.querySelector(`input[name="country"][value="${e.detail.id}"]`);
    if (r && !r.checked) { r.checked = true; setPrice(e.detail); calculate(); }
  });
  $('#calc-send').addEventListener('click', () => { document.dispatchEvent(new CustomEvent('calc-send', { detail: last })); });
  calculate();
};
// #calc появляется в главе «Аукцион», которую build.js собирает после первого кадра
if (window.__built) initCalc(); else document.addEventListener('reis:built', initCalc, { once: true });
