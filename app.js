/*
 * 電子名片｜01 個人資料  02 聯絡與網站入口  03 聯絡人檔案。
 * 圖片、聯絡方式與連結在 profile.js 修改，視覺在 styles.css 修改。
 */
(() => {
  'use strict';
  const profile = window.CARD_PROFILE;
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);

  // 01｜以文字節點同步資料，照片沿用原始名片檔案。
  $('#profile-name').textContent = profile.name;
  $('.role').textContent = profile.role;
  $('.specialties').textContent = profile.specialties;
  $('.intro').textContent = profile.intro;
  $('.avatar').src = profile.portrait;
  $('.avatar').alt = profile.name;
  $('.wordmark-name').textContent = profile.name;
  document.title = `${profile.name}｜個人名片`;

  // 02｜網址限 HTTPS、電話與 Email；未填寫的入口不輸出。
  function safeURL(value) {
    if (typeof value !== 'string') return '';
    try {
      const url = new URL(value);
      return ['https:', 'tel:', 'mailto:'].includes(url.protocol) ? url.href : '';
    } catch { return ''; }
  }
  const external = href => href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '';
  const contactURLs = { phone: 'tel:' + profile.phone, email: 'mailto:' + profile.email };
  $('#contact-links').innerHTML = profile.contacts.map(contact => {
    const href = safeURL(contactURLs[contact.kind] || contact.href);
    if (!href) return '';
    return `<a class="contact-link contact-${escape(contact.kind)}" href="${escape(href)}"${external(href)}><img src="assets/icons/${escape(contact.icon)}.svg" width="24" height="24" alt=""><span>${escape(contact.label)}</span></a>`;
  }).join('');
  $('#expertise-list').innerHTML = profile.expertise.map(item => `<article class="expertise-card"><img src="assets/icons/${escape(item.icon)}.svg" width="22" height="22" alt=""><h3>${escape(item.title)}</h3><p>${escape(item.text)}</p></article>`).join('');
  $('#more-links').innerHTML = profile.links.map(item => {
    const href = safeURL(item.href);
    return href ? `<a class="more-link" href="${escape(href)}"${external(href)}><strong>${escape(item.title)}</strong><span>${escape(item.description)}</span></a>` : '';
  }).join('');
  document.querySelectorAll('[data-portfolio]').forEach(link => { link.href = safeURL(profile.portfolio); });
  $('.footer-email').href = safeURL('mailto:' + profile.email);
  $('.footer-email').textContent = profile.email;

  // 03｜從同一份資料生成 vCard，點擊後可匯入手機的聯絡人。
  const cardText = value => String(value).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
  const vcard = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${cardText(profile.familyName)};${cardText(profile.givenName)};;;`,
    `FN:${cardText(profile.name)}`,
    `TITLE:${cardText(profile.role)}`,
    `TEL;TYPE=CELL:${profile.phone}`,
    `EMAIL;TYPE=INTERNET:${profile.email}`,
    `URL:${profile.website}`,
    `NOTE:${cardText(profile.specialties)}`,
    'END:VCARD',
    ''
  ].join('\r\n');
  const contactFile = URL.createObjectURL(new Blob([vcard], { type: 'text/vcard;charset=utf-8' }));
  $('#save-contact').href = contactFile;
  $('#save-contact').download = 'Louis-Li.vcf';
  $('#save-contact').hidden = false;
  window.addEventListener('pagehide', event => {
    if (!event.persisted) URL.revokeObjectURL(contactFile);
  });
})();
