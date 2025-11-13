async function processOutbox() {
  const all = await getOutbox();
  if (!all || all.length===0) return;
  // In demo we just mark items synced
  await markOutboxSynced();
  try { if (typeof window.renderOutbox === 'function') window.renderOutbox(); } catch(_) {}
  try { localStorage.setItem('lastSyncedAt', new Date().toISOString()); } catch(_){}
  window.dispatchEvent(new CustomEvent('outbox-synced'));
  console.log('Outbox processed (demo)');
}
window.addEventListener('online', () => {
  processOutbox();
});
