// 유기화학 전공자가 스테이지 내용을 확인할 검토표를 만든다.
// 사용: node scripts/review-sheet.mjs > docs/review/stages.md
import { WORLDS } from '../src/stages/index.js';
import { SOURCES } from '../src/stage-sources.js';

const GRADE = { rule: '정답 규칙', model: '정성 모델', fact: '문헌값' };
const graded = (s) => `_${GRADE[s.grade]}_${s.source ? ` — ${s.source.map((key) => `[${SOURCES[key][0]}](${SOURCES[key][1].replaceAll('(', '%28').replaceAll(')', '%29')})`).join(', ')}` : ''}`;
const goal = ({ goal: { check, ...rest } }) => `${check} ${JSON.stringify(rest)}`;
const STEP = {
  read: (s) => [`**설명 · ${s.title}** ${graded(s)}`, s.body],
  do: (s) => [`**미션** ${s.text}`, `정답 조건: \`${goal(s)}\``, `힌트: ${[s.hint].flat().join(' → ')}`, `피드백: ${s.feedback} ${graded(s)}`, ...(s.extraClues ? [`단서: ${s.extraClues.join(' / ')}`] : [])],
  quiz: (s) => [`**문제** ${s.q}`, ...s.options.map((o) => `${o.ok ? '✔' : '✘'} ${o.t} → ${o.why}`)],
};

const out = [`# 스테이지 내용 검토표

- 검토자(이름·소속):
- 검토 날짜:

스테이지마다 \`정확함\`에 표시하거나 \`의견\`에 고칠 내용을 적는다. 특히 정답 조건, 오답 이유, \`정성 모델\`로 적은 단순화가 오개념을 만들지 않는지 본다.`];
for (const [k, world] of WORLDS.entries()) {
  out.push(`## 월드 ${k + 1}. ${world.title}`);
  for (const stage of world.stages) {
    out.push(`### ${stage.id} ${stage.title}`);
    stage.steps.forEach((step, i) => out.push(STEP[step.kind](step).map((line, n) => (n ? `   - ${line}` : `${i + 1}. ${line}`)).join('\n')));
    out.push('- [ ] 정확함\n- 의견:');
  }
}
console.log(out.join('\n\n'));
