import w1 from './w01-shape.js';
import w2 from './w02-alkanes.js';
import w3 from './w03-alkenes.js';
import w4 from './w04-aromatic.js';
import w5 from './w05-stereo.js';
import w6 from './w06-substitution.js';
import w7 from './w07-alcohols.js';
import w8 from './w08-carbonyl.js';
import w9 from './w09-acids-amines.js';
import w10 from './w10-spectroscopy.js';
import w11 from './w11-life.js';

export const WORLDS = [
  w1,
  w2,
  w3,
  w4,
  w5,
  w6,
  w7,
  w8,
  w9,
  w10,
  w11,
];

export const STAGES = WORLDS.flatMap(({ id, title, source, stages }) =>
  stages.map((stage) => ({ ...stage, world: { id, title, source } })));

// uff.scanDihedral(relax: true, 15° 간격)의 상대 에너지(kcal/mol), 0°→180°. 좌우 대칭이라 절반만 둔다.
// 실시간 계산은 뷰테인에서 1초 이상 화면을 막는다. test/stages.test.js가 엔진과 다시 대조한다.
export const CURVES = {
  ethane: [2.9, 2.5, 1.5, 0.4, 0.0, 0.4, 1.5, 2.5, 2.9, 2.5, 1.5, 0.4, 0.0],
  butane: [10.5, 9.8, 7.3, 4.1, 2.0, 1.6, 2.3, 3.6, 4.3, 3.8, 2.2, 0.7, 0.0],
  ethylene: [0.0, 2.6, 9.6, 19.3, 29.0, 36.2, 38.7, 36.2, 29.0, 19.3, 9.6, 2.6, 0.0],
};
