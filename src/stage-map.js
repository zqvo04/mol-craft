import { STAGES, WORLDS } from './stages/index.js';
import { isUnlocked, nextStage } from './stage-engine.js';

const $ = (id) => document.getElementById(id);
export const starText = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
export const isConquered = (world, progress) => world.stages.every((s) => progress.stages[s.id]);

function nodeHtml(stage, progress, next) {
  const stars = progress.stages[stage.id] ?? 0;
  const open = isUnlocked(WORLDS, progress, stage.id);
  const status = stars ? `별 ${stars}개` : open ? '도전 가능' : '잠김';
  const look = [stage.boss && 'boss', stars && 'cleared', stage === next && 'next'].filter(Boolean).join(' ');
  return `<li><button type="button" class="stage-node ${look}" data-stage="${stage.id}" ${open ? '' : 'disabled'} aria-label="${stage.id} ${stage.title}${stage.boss ? ', 보스' : ''}, ${status}">${stage.id}</button>
    <span>${stage.title}</span><small${stars ? ' class="stars"' : ''}>${stars ? starText(stars) : stage.boss && open ? '보스 도전' : status}</small></li>`;
}

// 스테이지가 많아 월드는 접어 두고 지금 도전할 월드(또는 방금 나온 월드) 하나만 펼친다.
export function renderMap(progress, worldId) {
  const upNext = nextStage(STAGES, progress);
  const current = worldId ?? (upNext ?? STAGES.at(-1)).world.id;
  const total = STAGES.reduce((sum, s) => sum + (progress.stages[s.id] ?? 0), 0);
  $('stage-total').textContent = `★ ${total} / ${STAGES.length * 3}`;
  $('stage-worlds').innerHTML = WORLDS.map((world, k) => {
    const cleared = world.stages.filter((s) => progress.stages[s.id]).length;
    const locked = !isUnlocked(WORLDS, progress, world.stages[0].id);
    const next = world.stages.find((s) => s.id === upNext?.id);
    return `<details class="stage-world" ${world.id === current ? 'open' : ''}>
      <summary><b>월드 ${k + 1}</b> ${world.title}${isConquered(world, progress) ? ' <span class="stage-badge">정복</span>' : ''}<small>${cleared} / ${world.stages.length}</small></summary>
      ${locked ? '<p>앞 월드에서 스테이지 4개를 깨면 열립니다.</p>' : ''}
      <ol>${world.stages.map((s) => nodeHtml(s, progress, next)).join('')}</ol></details>`;
  }).join('');
}
