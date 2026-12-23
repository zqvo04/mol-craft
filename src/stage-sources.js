// '문헌값' 단계가 기대는 자료. 값을 바꾸면 여기 적힌 원문과 다시 맞춰 본다(마지막 대조 2026-12-23).
const openstax = (slug) => [`OpenStax Organic Chemistry ${slug.split('-', 2).join('.')}`, `https://openstax.org/books/organic-chemistry/pages/${slug}`];
const pubchem = (name, cid) => [`PubChem ${name}`, `https://pubchem.ncbi.nlm.nih.gov/compound/${cid}`];
const nist = (name, cas) => [`NIST CCCBDB ${name}`, `https://cccbdb.nist.gov/exp2x.asp?casno=${cas}`];

export const SOURCES = {
  water: nist('물', 7732185),
  ammonia: nist('암모니아', 7664417),
  oxirane: nist('에틸렌 옥사이드', 75218),
  ethylene: openstax('1-8-sp2-hybrid-orbitals-and-the-structure-of-ethylene'),
  acetylene: openstax('1-9-sp-hybrid-orbitals-and-the-structure-of-acetylene'),
  alkanes: openstax('3-5-properties-of-alkanes'),
  ethane: openstax('3-6-conformations-of-ethane'),
  butane: openstax('3-7-conformations-of-other-alkanes'),
  smallRings: openstax('4-4-conformations-of-cycloalkanes'),
  methylcyclohexane: openstax('4-7-conformations-of-monosubstituted-cyclohexanes'),
  irTable: openstax('12-7-interpreting-infrared-spectra'),
  irGroups: openstax('12-8-infrared-spectra-of-some-common-functional-groups'),
  nmr: openstax('13-4-chemical-shifts-in-1h-nmr-spectroscopy'),
  benzene: openstax('15-2-structure-and-stability-of-benzene'),
  phenol: openstax('17-2-properties-of-alcohols-and-phenols'),
  epoxide: openstax('18-4-cyclic-ethers-epoxides'),
  acids: openstax('20-2-structure-and-properties-of-carboxylic-acids'),
  acidSpectra: openstax('20-8-spectroscopy-of-carboxylic-acids-and-nitriles'),
  enol: openstax('22-1-keto-enol-tautomerism'),
  glucose: openstax('25-5-cyclic-structures-of-monosaccharides-anomers'),
  aminoAcids: openstax('26-1-structures-of-amino-acids'),
  fats: openstax('27-1-waxes-fats-and-oils'),
  propanolBp: pubchem('1-프로판올', 1031),
  isopropanolBp: pubchem('2-프로판올', 3776),
  ethylMethylEtherBp: pubchem('에틸 메틸 에터', 10903),
  butaneBp: pubchem('뷰테인', 7843),
  isobutaneBp: pubchem('아이소뷰테인', 6360),
  glycineMp: pubchem('글리신', 750),
  ethyleneBarrier: ['Douglas 외, J. Chem. Phys. 23, 315 (1955)', 'https://scilit.com/publications/796fad4e903048dd554b88ec16ad3f22'],
  peroxide: ['LibreTexts 브로민화 수소와 알켄: 과산화물 효과', 'https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Supplemental_Modules_(Organic_Chemistry)/Polymers/Hydrogen_Bromide_and_Alkenes%3A_The_Peroxide_Effect'],
  tribromophenol: ['LibreTexts 페놀의 고리 반응', 'https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Supplemental_Modules_(Organic_Chemistry)/Phenols/Reactivity_of_Phenols/Ring_Reactions_of_Phenol'],
  irAlcohol: ['LibreTexts IR 흡수 표', 'https://chem.libretexts.org/Bookshelves/Organic_Chemistry/Introduction_to_Organic_Spectroscopy/04%3A_Infrared_Spectroscopy/4.05_IR_Data_Table'],
};
