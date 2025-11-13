if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/public/sw.js', { scope: '/' })
      .then(reg => {
        console.log('SW registered', reg.scope);
        if (reg.waiting) console.log('SW waiting');
        reg.addEventListener('updatefound', () => {
          const newWorker = reg.installing;
          newWorker && newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('New content is available; will use on next load.');
            }
          });
        });
      })
      .catch(err => console.error('SW failed', err));
  });
}
