document.addEventListener('click', function (e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  e.preventDefault();
  webviewApi.postMessage({ act: el.getAttribute('data-act') });
});
