// <head>에서 가장 먼저 도는 일반 스크립트. 첫 페인트 전에 저장된 테마를 적용한다 —
// body 하단까지 기다리면 시스템은 라이트인데 사용자가 다크를 저장한 경우 한 프레임
// 라이트로 그려졌다 다크로 바뀌는 깜빡임(FOUC)이 생긴다.
(() => {
  const root = document.documentElement;
  // 브라우저가 저장소를 막으면 localStorage에 접근하는 것만으로 예외가 난다.
  const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
  const saved = read('mol-craft-theme');
  if (saved === 'light' || saved === 'dark') root.dataset.theme = saved;
  // 학습 단계: 처음 온 사용자는 기초 모드(고교 화학 수준)로 시작한다.
  root.dataset.level = read('mol-craft-level') === 'advanced' ? 'advanced' : 'basic';

  // 시작에 실패하면 빈 화면 대신 이유를 보여 준다. app.js가 끝까지 뜨면 data-ready를 붙인다.
  const hasWebGL = () => {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  };
  const showStartError = () => {
    if (root.dataset.ready || document.getElementById('start-error')) return;
    const [title, message] = hasWebGL()
      ? ['앱을 시작하지 못했습니다', '필요한 파일을 받지 못했거나 오래된 브라우저일 수 있습니다. 연결을 확인하고 새로고침하세요. 계속되면 브라우저를 최신 버전으로 업데이트하세요.']
      : ['3D 화면을 켤 수 없습니다', '이 브라우저에서 WebGL을 쓸 수 없습니다. 브라우저 설정에서 하드웨어(그래픽) 가속을 켜고 다시 시작하거나, 다른 최신 브라우저로 열어 보세요.'];
    const box = document.createElement('div');
    box.id = 'start-error';
    box.setAttribute('role', 'alert');
    const heading = document.createElement('strong');
    heading.textContent = title;
    const text = document.createElement('p');
    text.textContent = message;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = '새로고침';
    button.addEventListener('click', () => location.reload());
    box.append(heading, text, button);
    document.body.append(box);
  };
  // 파일을 받지 못한 오류는 버블링하지 않아 캡처 단계에서 듣는다. 확장 프로그램의 오류는 거른다.
  window.addEventListener('error', (event) => {
    const url = event.target instanceof HTMLScriptElement ? event.target.src : event.filename;
    if (!url?.startsWith(location.origin)) return;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showStartError, { once: true });
    else showStartError();
  }, true);
  window.addEventListener('unhandledrejection', showStartError); // 첫 화면을 그리다 실패한 경우
})();
