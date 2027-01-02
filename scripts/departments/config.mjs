// 학과 대조(scripts/departments/check.mjs)에서 사람이 판단해 적어 두는 표.
// 이름이 비슷하다는 이유로 자동으로 잇지 않으므로, 이어야 할 이름은 전부 여기에 적는다.

/** 학부 페이지가 통째로 깨졌는지 보는 하한. 2026-12 기준 단과대 14개, 학과 66개. */
export const MIN_COLLEGES = 12;
export const MIN_DEPARTMENTS = 58;

/**
 * 단과대 표기 → 홈페이지 단과대명(602 페이지 또는 상세 탭 표기).
 * 서버 College enum은 독립학부를 "단과대구분없음"으로 묶는다.
 */
export const COLLEGE_ALIASES = {
  단과대구분없음: "동북아국제통상물류학부",
  "단과대구분없음(법학)": "법학부",
};

/** 학과 표기 → 홈페이지 학과명. 공백·붙임표·괄호 차이와 상세 탭 표기는 적지 않아도 이어진다. */
export const DEPARTMENT_ALIASES = {
  // 서버 Department.TECHNO_MANAGEMENT의 한글명
  계약학과: "테크노경영학과",
};

/**
 * 홈페이지에 없어도 코드에 두는 이름. 과거 학기 강의를 찾는 데 필요하므로 지우지 않는다.
 * college를 적은 이름은 홈페이지에 없더라도 그 단과대에 있는지 확인한다.
 */
export const CODE_ONLY_ALLOWED = {
  "경제학과(야)": {
    college: "글로벌정경대학",
    reason: "야간 과정. 학과 코드(0000701)가 따로 있어 과거 강의 검색에 필요",
  },
  "무역학부(야)": {
    college: "글로벌정경대학",
    reason: "야간 과정. 학과 코드(0000703)가 따로 있어 과거 강의 검색에 필요",
  },
  전자공학전공: {
    college: "공과대학",
    reason: "전자공학부의 전공. 학과 코드(0000828)가 따로 있어 과거 강의 검색에 필요",
  },
  "광전자공학전공(연계)": { reason: "연계전공" },
  "물류학전공(연계)": { reason: "연계전공" },
  미래교육디자인연계전공: { reason: "연계전공" },
  미래자동차연계전공: { reason: "연계전공" },
  반도체융합전공: { reason: "연계전공" },
  소셜데이터사이언스연계전공: {
    reason: "연계전공. 홈페이지에서는 주석 처리됨",
  },
  인문문화예술기획연계전공: { reason: "연계전공" },
  지능형로봇시스템연계전공: { reason: "연계전공" },
  창의적디자인연계전공: { reason: "연계전공" },
  국제개발협력연계전공: { reason: "연계전공" },
  "HUSS(타대학)": { reason: "HUSS 사업단 강의 구분" },
  HUSS포용사회이니셔티브학부: { reason: "HUSS 사업단 강의 구분" },
  교양: { reason: "학과가 아닌 강의 구분" },
  일선: { reason: "학과가 아닌 강의 구분" },
  교직: { reason: "학과가 아닌 강의 구분" },
  군사학: { reason: "학과가 아닌 강의 구분" },
};

const NO_SERVER_CODE = "서버에 학과 코드가 없어 강의 검색 결과가 나올 수 없음";

/** 홈페이지에는 있지만 강의 데이터를 다루는 목록에는 넣지 않는 학과. */
export const HOMEPAGE_ONLY_ALLOWED = {
  테크노경영학과: NO_SERVER_CODE,
  국제자유전공학부: NO_SERVER_CODE,
  융합학부: NO_SERVER_CODE,
};

/**
 * 예고된 개편. 서버 enum이 바뀌기 전에는 코드가 옛 이름을 쓰는 것이 맞다.
 * 서버와 웹이 새 이름으로 바뀌면 항목을 지운다.
 * 출처: https://www.inu.ac.kr/inu/787/subview.do 연혁
 */
export const PENDING_CHANGES = [
  { from: "정보기술대학", to: "인공지능대학", effective: "2027-03" },
  {
    from: "정보통신공학과",
    to: "인공지능정보통신공학부",
    effective: "2027-03",
  },
  {
    from: "임베디드시스템공학과",
    to: "인공지능시스템공학과",
    effective: "2027-03",
  },
  {
    from: null,
    to: "인공지능전공",
    effective: "2027-03",
    note: "컴퓨터공학부 전공 신설",
  },
];
