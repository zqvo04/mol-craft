// 테마 토글. 저장된 선택이 없으면 시스템 설정을 그대로 따르고(root에
// data-theme을 안 둠 — CSS의 prefers-color-scheme이 계속 실시간 반영),
// 사용자가 한 번 고르면 그 이후로는 시스템이 바뀌어도 선택이 우선한다.
(() => {
  const root = document.documentElement;
  const btn = document.getElementById('theme-toggle');
  const systemDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved = () => root.dataset.theme || (systemDark() ? 'dark' : 'light');
  const sync = () => btn.setAttribute('aria-pressed', String(resolved() === 'dark'));
  btn.addEventListener('click', () => {
    const next = resolved() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('mol-craft-theme', next); } catch { /* 저장 불가여도 이번 방문에는 적용 */ }
    sync();
    document.dispatchEvent(new CustomEvent('mol-craft-theme-change'));
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (!root.dataset.theme) { sync(); document.dispatchEvent(new CustomEvent('mol-craft-theme-change')); }
  });
  sync();
})();
