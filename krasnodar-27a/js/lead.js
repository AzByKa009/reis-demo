/* Заявка: проверка полей, готовый текст в WhatsApp / Telegram / MAX, звонок.
   Если в SITE.lead.endpoint указан адрес бота владельца — заявка дополнительно уходит туда (POST JSON). */
(() => {
  const S = window.SITE, U = window.U;
  const form = U && U.$('#lead-form');
  if (!S || !form) return;
  const K = S.contacts, { esc, tx } = U;
  const CH = {
    whatsapp: { name: 'WhatsApp', on: !!K.whatsapp, url: (t) => `https://wa.me/${K.whatsapp}?text=${encodeURIComponent(t)}` },
    telegram: { name: 'Telegram', on: !!K.telegram, url: (t) => `https://t.me/${K.telegram}?text=${encodeURIComponent(t)}` },
    max: { name: 'MAX', on: !!K.max, url: () => K.max },
    call: { name: 'Позвоните мне', on: true, url: null },
  };
  const list = S.lead.channels.filter((c) => CH[c] && CH[c].on);
  U.$('#lead-channel').innerHTML = list.map((c, i) => `<label><input type="radio" name="channel" value="${c}"${i ? '' : ' checked'}><span>${esc(CH[c].name)}</span></label>`).join('');
  const btn = U.$('#lead-submit');
  const chan = () => (form.querySelector('input[name="channel"]:checked') || {}).value || 'call';
  const label = () => ({ whatsapp: 'Отправить в WhatsApp', telegram: 'Отправить в Telegram', max: 'Скопировать и открыть MAX', call: 'Жду звонка' }[chan()]);
  const setBtn = () => { btn.textContent = label(); };
  setBtn();
  form.addEventListener('change', (e) => { if (e.target.name === 'channel') setBtn(); });

  let calc = null;
  document.addEventListener('calc-send', (e) => {
    calc = e.detail; const p = U.$('#form-calc');
    if (calc) { p.hidden = false; p.textContent = U.nb(`К заявке приложен расчёт: ${calc.country}, ${calc.price}, ${calc.age}, ${calc.cc} см³, ${calc.hp} л. с. — ${calc.total}`); }
  });

  const f = form.elements;
  f.phone.addEventListener('input', () => {
    let d = f.phone.value.replace(/\D/g, '');
    if (!d) { f.phone.value = ''; return; }
    if (d[0] === '8') d = '7' + d.slice(1); if (d[0] !== '7') d = '7' + d; d = d.slice(0, 11);
    const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)];
    f.phone.value = '+7' + (p[0] ? ' ' + p[0] : '') + (p[1] ? ' ' + p[1] : '') + (p[2] ? '-' + p[2] : '') + (p[3] ? '-' + p[3] : '');
  });
  const text = () => {
    const l = [S.lead.message, `Имя: ${f.name.value.trim()}`, `Телефон: ${f.phone.value.trim()}`];
    if (f.car.value.trim()) l.push(`Ищу: ${f.car.value.trim()}`);
    if (calc) l.push(`Расчёт с сайта: ${calc.country}, ${calc.price}, ${calc.age}, ${calc.cc} см³, ${calc.hp} л. с. — ${calc.total}`.replace(/ /g, ' '));
    l.push(`Ответить: ${CH[chan()].name}`);
    return l.join('\n');
  };
  const err = (el, bad) => el.closest('.field').classList.toggle('is-invalid', bad);
  ['name', 'phone'].forEach((n) => f[n].addEventListener('input', () => err(f[n], false)));
  f.consent.addEventListener('change', () => U.$('.field__err--consent').classList.remove('is-shown'));

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nameBad = f.name.value.trim().length < 2;
    const digits = f.phone.value.replace(/\D/g, '');
    const phoneBad = digits.length < 10 || digits.length > 11;
    const consentBad = !f.consent.checked;
    err(f.name, nameBad); err(f.phone, phoneBad);
    U.$('.field__err--consent').classList.toggle('is-shown', consentBad);
    if (nameBad || phoneBad || consentBad) { (nameBad ? f.name : phoneBad ? f.phone : f.consent).focus(); return; }
    const t = text(), ch = chan(), after = U.$('#lead-after');
    U.goal('lead_' + ch);
    // бот владельца (по умолчанию выключен)
    let sent = false;
    if (S.lead.endpoint) {
      try {
        const r = await fetch(S.lead.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: f.name.value.trim(), phone: f.phone.value.trim(), car: f.car.value.trim(), channel: ch, calc, text: t, page: location.href }) });
        sent = r.ok;
      } catch (er) { sent = false; }
    }
    try { await navigator.clipboard.writeText(t); } catch (er) { /* без буфера обмена */ }
    after.hidden = false;
    if (ch === 'call') {
      after.innerHTML = tx(sent ? 'Заявка у менеджера. Перезвоним в рабочее время.' : S.lead.endpoint ? 'Не получилось отправить. Позвоните нам: ' + K.phone : 'Заявка собрана, текст скопирован. В демо она никуда не уходит: на сайте клиента её получит бот владельца в Telegram или MAX.');
      U.toast(sent ? 'Заявка отправлена' : 'Текст заявки скопирован');
      return;
    }
    const url = CH[ch].url(t);
    after.innerHTML = `${tx(ch === 'max' ? 'Текст заявки скопирован, вставьте его в чат.' : 'Открываем чат с готовым текстом.')} ${tx('Если окно не открылось —')} <a href="${esc(url)}" target="_blank" rel="noopener">${tx('открыть ' + CH[ch].name)}</a>.`;
    U.toast(ch === 'max' ? 'Текст скопирован — вставьте его в чат MAX' : 'Открываем ' + CH[ch].name);
    window.open(url, '_blank', 'noopener');
  });
})();
