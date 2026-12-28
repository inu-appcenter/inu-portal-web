import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src");

// 기존 코드 중 아직 URL 쿼리/ID 기반 조회로 전환되지 않은 레거시 location.state 전달 파일 목록.
// 신규 파일/신규 navigate(..., { state }) 추가는 반드시 URL 쿼리 파라미터로 전달해야 한다.
const LEGACY_STATE_ALLOWLIST = new Set([
  "src/components/mobile/timetable/CourseResultList.tsx",
  "src/components/mobile/timetable/ClassDetailBottomSheet.tsx",
  "src/components/mobile/timetable/wizard/WizardCourseSearchSheet.tsx",
  "src/components/mobile/timetable/wizard/group/GroupWizardCourseSearchSheet.tsx",
  "src/pages/mobile/MobileBus/MobileBusDetailPage.tsx",
  "src/pages/mobile/MobileBus/MobileBusInfoPage.tsx",
  "src/pages/mobile/MobileBus/MobileBusMapPage.tsx",
  "src/pages/mobile/MobileCalendarPage.tsx",
  "src/pages/mobile/MobileClubPage.tsx",
  "src/pages/mobile/courseReview/MobileCourseReviewListPage.tsx",
  "src/pages/mobile/phonebook/MobilePhoneBookPage.tsx",
  "src/pages/mobile/phonebook/MobilePhoneBookSearchPage.tsx",
  "src/pages/mobile/search/MobileUnifiedSearchPage.tsx",
  "src/pages/mobile/timetable/MobileTimetableImageImportPage.tsx",
  "src/pages/mobile/MobileUtilPage.tsx",
  "src/pages/mobile/home/MobileHomePage.tsx",
  "src/components/mobile/home/HomeClubWidget.tsx",
  "src/components/mobile/home/HomeCalendarWidget.tsx",
  "src/components/mobile/home/HomeBusWidget.tsx",
  "src/components/mobile/util/ClubSection.tsx",
  "src/components/mobile/campus/CampusCalendarWidget.tsx",
]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__" || entry.name === "node_modules") continue;
      walk(full, out);
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.(test|spec)\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function getLineNumber(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

function stripLineComment(line) {
  return line.replace(/\/\/.*$/, "");
}

function findMatchingBrace(text, openIndex) {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    const ch = text[i];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

const files = walk(SRC_DIR);
const violations = [];
const matchedLegacyFiles = new Set();

const NAVIGATE_CALL_RE = /\bnavigate\s*\(/g;
const EMPTY_OFFERINGS_RE = /\buseCourseOfferings\s*\(\s*\)/g;
const UNDEF_OFFERINGS_RE = /\buseCourseOfferings\s*\(\s*undefined\s*,\s*undefined\b/g;

for (const filePath of files) {
  const rel = path.relative(ROOT, filePath).replace(/\\/g, "/");
  const content = fs.readFileSync(filePath, "utf8");

  // Rule A: 비-메인탭 navigate(..., { state: { ... } }) 정적 검사
  NAVIGATE_CALL_RE.lastIndex = 0;
  let match;
  while ((match = NAVIGATE_CALL_RE.exec(content)) !== null) {
    const lineStart = content.lastIndexOf("\n", match.index) + 1;
    const prefix = content.slice(lineStart, match.index);
    if (prefix.includes("//")) continue;

    // navigate(...) 내부에서 options 객체의 state: { ... } 탐색
    const snippet = content.slice(match.index, Math.min(content.length, match.index + 800));
    const stateMatch = /\bstate\s*:\s*\{/.exec(snippet);
    if (!stateMatch) continue;

    const braceStart = stateMatch.index + stateMatch[0].length - 1;
    const braceEnd = findMatchingBrace(snippet, braceStart);
    if (braceEnd === -1) continue;

    const stateBody = snippet.slice(braceStart + 1, braceEnd).trim();
    const cleaned = stateBody
      .split("\n")
      .map(stripLineComment)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    // 오직 isTabNavigation 플래그만 있는 경우 허용
    if (/^isTabNavigation\s*:\s*true\s*,?$/.test(cleaned)) {
      continue;
    }

    const lineNo = getLineNumber(content, match.index + stateMatch.index);
    if (LEGACY_STATE_ALLOWLIST.has(rel)) {
      matchedLegacyFiles.add(rel);
      continue;
    }

    violations.push({
      rule: "NO_LOCATION_STATE",
      file: rel,
      line: lineNo,
      message:
        "비-메인탭 navigate()에 state를 전달하면 앱(멀티 웹뷰)에서 유실됩니다. URL 쿼리 파라미터 또는 ID 기반 재조회를 사용하세요.",
    });
  }

  // Rule B: useCourseOfferings() / useCourseOfferings(undefined, undefined) 검사
  for (const re of [EMPTY_OFFERINGS_RE, UNDEF_OFFERINGS_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(content)) !== null) {
      const lineStart = content.lastIndexOf("\n", m.index) + 1;
      const prefix = content.slice(lineStart, m.index);
      if (prefix.includes("//")) continue;
      violations.push({
        rule: "REQUIRE_OFFERING_TERM",
        file: rel,
        line: getLineNumber(content, m.index),
        message:
          "useCourseOfferings는 year와 term이 없으면 비활성화되어 빈 배열만 반환합니다. 학기 값(및 단건 조회 시 keyword 필터)을 전달하세요.",
      });
    }
  }
}

if (violations.length > 0) {
  console.error(`\n[verify:navigation] ${violations.length}건의 멀티 웹뷰 라우팅/조회 규칙 위반이 발견되었습니다:\n`);
  for (const v of violations) {
    console.error(`  - [${v.rule}] ${v.file}:${v.line}`);
    console.error(`    ${v.message}`);
  }
  console.error("");
  process.exit(1);
}

console.log(
  `[verify:navigation] 통과 (${files.length}개 파일 검사, 레거시 allowlist 매칭 ${matchedLegacyFiles.size}개 파일)`,
);
