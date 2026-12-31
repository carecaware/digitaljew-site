/* Botões "Baixar pela Play Store" (<a class="bt-loja" data-loja>). O endereço fica em config.js (playStore):
   sem ele, o botão mostra o selo "em breve" e não abre nada. */
(function () {
  var url = (window.DIGITALJEW_CONFIG || {}).playStore || '';
  [].forEach.call(document.querySelectorAll('[data-loja]'), function (b) {
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.6"/><path d="M12 7v7m-3-3 3 3 3-3M10.5 18h3"/></svg>'
      + '<span><small>Baixar pela</small><b>Play Store</b></span>' + (url ? '' : '<em>em breve</em>');
    if (url) { b.href = url; b.target = '_blank'; b.rel = 'noopener'; }
    else { b.setAttribute('role', 'link'); b.setAttribute('aria-disabled', 'true'); }
  });
})();
