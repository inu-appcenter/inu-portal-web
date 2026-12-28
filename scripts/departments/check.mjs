// 인천대 홈페이지의 단과대·학과 목록을 뽑아 코드의 목록과 대조한다.
//
//   npm run departments:sync     홈페이지에서 새로 뽑아 스냅샷을 갱신하고 대조
//   npm run verify:departments   저장된 스냅샷으로만 대조(네트워크 없음)
//   npm run verify:departments -- --api=https://서버주소
//                                서버가 내려 주는 표시용 단과대(displayCollegeName)도 함께 대조
//
// 학과가 개편되면 departments:sync를 돌려 결과를 보고 코드를 직접 고친다. 자동으로 고치지 않는다.
//  - 소속은 홈페이지가 기준, 이름은 서버 Department·College enum이 기준이다.
//    필터의 이름은 서버로 그대로 전송되므로 홈페이지 표기를 옮겨 적으면 안 된다.
//  - 별칭, 허용 목록, 예고된 개편은 config.mjs에 적는다.
//
// 소속 불일치가 있거나 서버가 모르는 이름을 필터가 보내면 종료 코드 1, 실행 실패는 2.
// 서버 enum은 ../inu-portal-server(또는 INU_PORTAL_SERVER_DIR)가 있을 때만 대조한다.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { PENDING_CHANGES } from "./config.mjs";
import {
  HOMEPAGE_ORIGIN,
  assertPlausible,
  attachDetailNames,
  buildHomepageIndex,
  compareTarget,
  findNamesUnknownToServer,
  normalizeName,
  parseCollegeList,
  parseDetailTabs,
  parseServerEnums,
  readConstLiteral,
} from "./lib.mjs";

const ROOT = path.join(import.meta.dirname, "../..");
const SNAPSHOT_PATH = path.join(import.meta.dirname, "homepage.json");
const LIST_URL = `${HOMEPAGE_ORIGIN}/inu/602/subview.do`;
/** robots.txt의 Crawl-delay는 0.5초다. */
const REQUEST_INTERVAL_MS = 700;

const today = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());

const fetchHtml = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} 응답 ${response.status}`);
  return response.text();
};

const crawl = async () => {
  const list = parseCollegeList(await fetchHtml(LIST_URL));
  assertPlausible(list);

  const colleges = [];
  const notes = [];
  for (const item of list) {
    await sleep(REQUEST_INTERVAL_MS);
    const tabs = parseDetailTabs(await fetchHtml(item.detailUrl));
    const attached = attachDetailNames(item, tabs);
    colleges.push(attached.college);
    notes.push(...attached.notes);
  }
  // 독립학부 한 곳(법학부)만 탭이 없다. 더 많으면 탭 구조가 바뀐 것이다.
  const withoutTabs = colleges.filter((item) => !item.detailName);
  if (withoutTabs.length > 1)
    throw new Error(
      `상세 페이지 탭을 읽지 못했습니다: ${withoutTabs.map((item) => item.name).join(", ")}`,
    );
  return { snapshot: { source: LIST_URL, extractedAt: today(), colleges }, notes };
};

/** 서버 /api/departments의 표시용 단과대. 홈페이지와 그대로 같아야 한다. */
const loadApiTarget = async (origin) => {
  const url = new URL("/api/departments", origin).href;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${url} 응답 ${response.status}`);
  const { data } = await response.json();
  const entries = data
    .filter((item) => item.displayCollegeName)
    .map((item) => ({ name: item.name, college: item.displayCollegeName }));
  if (entries.length === 0)
    throw new Error(`${url} 응답에 displayCollegeName이 없습니다.`);
  return {
    name: "서버 API displayCollegeName",
    entries,
    complete: true,
    allowHomepageOnly: true,
  };
};

const readSource = (file) => readFileSync(path.join(ROOT, file), "utf8");

const loadServer = () => {
  const dir = path.join(
    process.env.INU_PORTAL_SERVER_DIR ?? path.join(ROOT, "../inu-portal-server"),
    "src/main/java/kr/inuappcenterportal/inuportal/domain/department/enums",
  );
  const files = ["College.java", "Department.java"].map((file) => path.join(dir, file));
  if (!files.every((file) => existsSync(file))) return null;
  return parseServerEnums(...files.map((file) => readFileSync(file, "utf8")));
};

const flatten = (collegeMap) =>
  Object.entries(collegeMap).flatMap(([college, names]) =>
    names.map((name) => ({ name, college })),
  );

const loadTargets = (server) => {
  const filterSource = readSource(
    "src/components/mobile/timetable/filter/courseFilterModel.ts",
  );
  const collegeDepartments = readConstLiteral(filterSource, "COLLEGE_DEPARTMENTS");
  const linkedMajors = readConstLiteral(filterSource, "LINKED_MAJORS");
  const displayOnlyColleges = readConstLiteral(filterSource, "DISPLAY_ONLY_COLLEGES");
  const navBar = readConstLiteral(
    readSource("src/resources/strings/navBarList.ts"),
    "navBarList",
  ).find((item) => item.title === "학과 홈페이지");
  const departmentMap = readConstLiteral(
    readSource("src/utils/ssvParser.ts"),
    "INU_DEPARTMENT_MAP",
  );

  const targets = [
    {
      name: "강의 필터 COLLEGE_DEPARTMENTS",
      entries: flatten(collegeDepartments),
      complete: true,
      allowHomepageOnly: true,
    },
    {
      name: "강의 필터 LINKED_MAJORS",
      entries: linkedMajors.map((name) => ({ name })),
      linked: true,
    },
    {
      name: "navBarList",
      entries: navBar.child.flatMap((college) =>
        college.subItems.map((item) => ({ name: item.title, college: college.title })),
      ),
      complete: true,
    },
    {
      name: "ssvParser INU_DEPARTMENT_MAP",
      entries: Object.values(departmentMap).map((item) => ({
        name: item.departmentName,
        college: item.collegeName,
      })),
      complete: true,
      allowHomepageOnly: true,
    },
  ];
  if (server)
    targets.push({
      name: "서버 Department enum",
      entries: server.departments.filter((item) => item.name !== "알 수 없는 값"),
      complete: true,
    });

  return {
    targets,
    sentNames: {
      departments: [...Object.values(collegeDepartments).flat(), ...linkedMajors],
      colleges: Object.keys(collegeDepartments).filter(
        (name) => !displayOnlyColleges.includes(name),
      ),
    },
  };
};

const printSection = (title, lines) => {
  if (lines.length === 0) return;
  console.log(`  ${title} ${lines.length}건`);
  lines.forEach((line) => console.log(`    - ${line}`));
};

const printResult = (result, verbose) => {
  console.log(`\n[${result.target}]`);
  console.log(`  소속 불일치 ${result.mismatches.length}건`);
  result.mismatches.forEach((item) =>
    console.log(`    - ${item.name}: ${item.current} → 홈페이지 ${item.homepage}`),
  );
  printSection(
    "홈페이지에만 있음",
    result.homepageOnly.map((item) => `${item.college} / ${item.name}`),
  );
  printSection(
    "코드에만 있음",
    result.codeOnly.map((item) => `${item.kind} ${item.name}`),
  );
  printSection(
    "이름 변경 의심",
    result.renameSuspects.map(
      (item) => `${item.name} ↔ ${item.candidates.join(", ")} (${item.reason})`,
    ),
  );
  if (verbose) {
    printSection(
      "학부 이름으로만 있음(참고)",
      result.divisionOnly.map((item) => `${item.college} / ${item.name}`),
    );
    printSection(
      "허용 목록(참고)",
      result.allowed.map((item) => `${item.name}: ${item.reason}`),
    );
  } else if (result.divisionOnly.length + result.allowed.length > 0) {
    console.log(
      `  참고: 학부 이름으로만 있음 ${result.divisionOnly.length}건, 허용 목록 ${result.allowed.length}건 (--verbose)`,
    );
  }
};

const printPendingChanges = (snapshot, targets) => {
  const index = buildHomepageIndex(snapshot);
  const isOnHomepage = (name) =>
    index.colleges.has(normalizeName(name)) || index.departments.has(normalizeName(name));
  const thisMonth = today().slice(0, 7);

  console.log("\n[개편 예정]");
  PENDING_CHANGES.forEach(({ from, to, effective, note }) => {
    const usedBy = from
      ? targets
          .filter((target) =>
            target.entries.some((item) => item.name === from || item.college === from),
          )
          .map((target) => target.name)
      : [];
    const status = effective <= thisMonth ? "시행 시기 지남, 서버 enum 확인 필요" : "예정";
    console.log(`  - ${effective} ${from ? `${from} → ${to}` : `${to} (${note})`} [${status}]`);
    console.log(`      홈페이지 표기: ${isOnHomepage(to) ? "새 이름 있음" : "아직 없음"}`);
    if (usedBy.length > 0) console.log(`      옛 이름 사용: ${usedBy.join(", ")}`);
  });
};

const main = async () => {
  const offline = process.argv.includes("--offline");
  const verbose = process.argv.includes("--verbose");
  const apiOrigin = process.argv
    .find((arg) => arg.startsWith("--api="))
    ?.slice("--api=".length);

  let snapshot;
  let notes = [];
  if (offline) {
    snapshot = JSON.parse(readFileSync(SNAPSHOT_PATH, "utf8"));
    assertPlausible(snapshot.colleges);
  } else {
    ({ snapshot, notes } = await crawl());
    writeFileSync(SNAPSHOT_PATH, `${JSON.stringify(snapshot, null, 2)}\n`);
  }

  const departmentCount = snapshot.colleges.reduce(
    (sum, item) => sum + item.departments.length,
    0,
  );
  console.log(
    `홈페이지 ${snapshot.extractedAt} 기준: 단과대 ${snapshot.colleges.length}개, 학과 ${departmentCount}개`,
  );
  printSection("목록과 상세 페이지가 다름", notes);

  const server = loadServer();
  if (!server) console.log("서버 저장소가 없어 서버 enum은 대조하지 않았습니다.");

  const { targets, sentNames } = loadTargets(server);
  if (apiOrigin) targets.push(await loadApiTarget(apiOrigin));
  const results = targets.map((target) => compareTarget(snapshot, target));
  results.forEach((result) => printResult(result, verbose));
  printPendingChanges(snapshot, targets);

  const unknownToServer = server ? findNamesUnknownToServer(server, sentNames) : [];
  if (unknownToServer.length > 0) {
    console.log("\n[서버가 모르는 필터 이름]");
    unknownToServer.forEach((name) => console.log(`  - ${name}`));
  }

  const mismatchCount = results.reduce((sum, item) => sum + item.mismatches.length, 0);
  console.log(`\n소속 불일치 합계 ${mismatchCount}건`);
  if (mismatchCount > 0 || unknownToServer.length > 0) process.exitCode = 1;
};

main().catch((error) => {
  console.error(`대조 실패: ${error.message}`);
  process.exitCode = 2;
});
