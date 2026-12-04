/* Подставляет реквизиты из config.js в политику, согласие и образец договора */
(() => {
  const S = window.SITE; if (!S) return;
  const L = S.legal, K = S.contacts, B = S.brand;
  const map = { brand: B.name, legalName: B.legalName, inn: L.inn, kpp: L.kpp, ogrn: L.ogrn, legalAddress: L.address, bank: L.bank, account: L.account, bik: L.bik, email: K.email, phone: K.phone, city: S.city.name, prefix: B.contractPrefix };
  document.querySelectorAll('[data-k]').forEach((el) => { const v = map[el.dataset.k]; if (v != null && v !== '') el.textContent = v; });
  if (!S.demo) document.querySelectorAll('[data-demo]').forEach((el) => el.remove());
  const t = document.querySelector('title'); if (t) t.textContent += ' — ' + B.name;
})();
