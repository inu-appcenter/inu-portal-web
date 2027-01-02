#!/usr/bin/env node
/**
 * Mixpanel 계측 전수 감사 스크립트.
 *
 * 검사 항목:
 * 1. src/pages/**, src/components/**, 핵심 브릿지/API 파일과 docs/mixpanel-manifest.json 1:1 대조
 * 2. src/router.tsx의 라우트 경로와 src/utils/mixpanelPageMap.ts 매핑 일치 여부
 * 3. src/utils/mixpanel.ts 및 src/** 내 trackEvent(...) 이벤트명 한국어 규격 여부
 * 4. src/utils/mixpanel.ts 내 속성 키 한국어 규격 여부 (예외: $user_id 등 내부 예약어)
 * 5. RootLayout.tsx 외 파일의 중복 trackPageView() 호출 여부
 * 6. trackEvent / mixpanelTrack 호출부 금지 PII 변수명 직접 전달 여부
 * 7. src/utils/mixpanel.ts 순환 참조(TDZ) 위험 import 여부
 *
 * 옵션:
 *   --init-manifest   현재 디스크 파일 목록으로 docs/mixpanel-manifest.json 초기화 (기존 항목 유지)
 *   --allow-pending   진행 중 Wave에서 '미점검' 상태는 경고만 출력 (최종 감사 시에는 제거)
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "docs", "mixpanel-manifest.json");
const MIXPANEL_PATH = path.join(ROOT, "src", "utils", "mixpanel.ts");
const PAGE_MAP_PATH = path.join(ROOT, "src", "utils", "mixpanelPageMap.ts");
const ROUTER_PATH = path.join(ROOT, "src", "router.tsx");
const ROUTES_PATH = path.join(ROOT, "src", "constants", "routes.ts");

const CORE_BRIDGE_FILES = [
  "src/apis/mobileAgentBridge.ts",
  "src/apis/lms.ts",
  "src/apis/library.ts",
  "src/apis/portal.ts",
  "src/apis/timetableNowBarBridge.ts",
  "src/utils/nativeLocation.ts",
  "src/utils/nativeShare.ts",
  "src/utils/fcm.ts",
  "src/utils/bridgeChannel.ts",
  "src/utils/bridgeCapabilities.ts",
  "src/utils/appBridgeAdapter.ts",
  "src/utils/ssvParser.ts",
  "src/utils/portalGradeSync.ts",
  "src/utils/portalSyncConsent.ts",
  "src/utils/pwaCleanup.ts",
  "src/hooks/useAgentBridge.ts",
  "src/hooks/useAgentChat.ts",
];

const args = new Set(process.argv.slice(2));
const INIT_MANIFEST = args.has("--init-manifest");
const ALLOW_PENDING = args.has("--allow-pending");

function toPosix(p) {
  return p.split(path.sep).join("/");
}

function walkSourceFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      results.push(...walkSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.(ts|tsx)$/.test(entry.name)) {
      results.push(toPosix(path.relative(ROOT, full)));
    }
  }
  return results.sort();
}

function getAllTargetFiles() {
  const pages = walkSourceFiles(path.join(ROOT, "src", "pages"));
  const components = walkSourceFiles(path.join(ROOT, "src", "components"));
  const bridges = CORE_BRIDGE_FILES.filter((rel) =>
    fs.existsSync(path.join(ROOT, rel)),
  );
  return [...new Set([...pages, ...components, ...bridges])].sort();
}

function isAutoExcludedFromManifest(rel, cleanSrc, hasMixpanelCall) {
  if (isAdminOrRemovedFile(rel)) return true;
  if (rel.startsWith("src/components/") && !hasMixpanelCall) {
    return !COMP_SIDE_EFFECT_RE.test(cleanSrc);
  }
  return false;
}

function initOrUpdateManifest() {
  let existing = { files: {} };
  if (fs.existsSync(MANIFEST_PATH)) {
    existing = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  }
  const files = getAllTargetFiles();
  const nextFiles = {};
  let added = 0;
  let skippedAutoExcluded = 0;
  for (const f of files) {
    if (existing.files && existing.files[f]) {
      nextFiles[f] = existing.files[f];
    } else {
      const rawSrc = fs.readFileSync(path.join(ROOT, f), "utf8");
      const cleanSrc = stripCommentsAndTypeImports(rawSrc);
      const hasMixpanelCall = MIXPANEL_CALL_RE.test(cleanSrc);
      if (isAutoExcludedFromManifest(f, cleanSrc, hasMixpanelCall)) {
        skippedAutoExcluded += 1;
        continue;
      }
      let status = "미점검";
      let reason = "";
      if (rawSrc.includes("mixpanel")) {
        status = "미점검";
        reason = "기존 Mixpanel 참조 있음 - 한국어/디버깅 규격 재점검 필요";
      }
      nextFiles[f] = { status, reason };
      added += 1;
    }
  }
  fs.mkdirSync(path.dirname(MANIFEST_PATH), { recursive: true });
  fs.writeFileSync(
    MANIFEST_PATH,
    JSON.stringify(
      {
        description: "Mixpanel 전수 점검 매니페스트 (status: '계측 완료' | '제외' | '미점검')",
        updatedAt: new Date().toISOString().slice(0, 10),
        files: nextFiles,
      },
      null,
      2,
    ) + "\n",
    "utf8",
  );
  console.log(
    `매니페스트 갱신 완료: 전체 ${files.length}개 (신규 ${added}개, 자동 제외 스킵 ${skippedAutoExcluded}개)`,
  );
}

if (INIT_MANIFEST) {
  initOrUpdateManifest();
  process.exit(0);
}

const errors = [];
const warnings = [];

function stripCommentsAndTypeImports(src) {
  return src
    .replace(/^\s*import\s+type\s+[^;\n]+;?/gm, "")
    .replace(/^\s*\/\/[^\r\n]*/gm, "")
    .replace(/^\s*\/\*[\s\S]*?\*\//gm, "");
}

const MIXPANEL_CALL_RE = /\b(mixpanelTrack\.\w+|trackEvent|identifyUser|resetMixpanel|initMixpanel)\s*\(/;
const PAGE_INTERACTION_RE = /\b(onClick|onSubmit|onChange|navigate|window\.open|useMutation|mobileAgentBridge|appBridge)\b|from\s+["']@\/apis\//;
const COMP_SIDE_EFFECT_RE = /\b(navigate|window\.open|useMutation|mobileAgentBridge|appBridge|bridgeChannel)\b|from\s+["']@\/apis\//;

function isAdminOrRemovedFile(rel) {
  return (
    rel.startsWith("src/pages/mobile/Admin/") ||
    rel.startsWith("src/components/admin/") ||
    rel.startsWith("src/components/mobile/admin/") ||
    rel === "src/pages/AgentPage.tsx"
  );
}

// 1. 매니페스트 전수 대조 + 진위 검증 (허위 '계측 완료' 및 임의 '제외' 차단)
if (!fs.existsSync(MANIFEST_PATH)) {
  errors.push("docs/mixpanel-manifest.json 파일이 없습니다. --init-manifest로 먼저 생성하세요.");
} else {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
  const diskFiles = getAllTargetFiles();
  const diskSet = new Set(diskFiles);
  const manifestFiles = manifest.files || {};
  const manifestKeys = Object.keys(manifestFiles);

  let pendingCount = 0;
  let doneCount = 0;
  let excludedCount = 0;
  let autoExcludedCount = 0;

  for (const f of diskFiles) {
    const rawSrc = fs.readFileSync(path.join(ROOT, f), "utf8");
    const cleanSrc = stripCommentsAndTypeImports(rawSrc);
    const hasMixpanelCall = MIXPANEL_CALL_RE.test(cleanSrc);

    if (!manifestFiles[f]) {
      if (isAutoExcludedFromManifest(f, cleanSrc, hasMixpanelCall)) {
        autoExcludedCount += 1;
        continue;
      }
      errors.push(`[매니페스트 누락] ${f}`);
      continue;
    }
    const item = manifestFiles[f];

    if (item.status === "계측 완료") {
      if (!hasMixpanelCall) {
        errors.push(`[허위 계측 완료] ${f} (실제 Mixpanel 호출 없음)`);
      }
      doneCount += 1;
    } else if (item.status === "제외") {
      if (!item.reason || !item.reason.trim()) {
        errors.push(`[제외 사유 누락] ${f}`);
      }
      if (!isAdminOrRemovedFile(f) && !hasMixpanelCall) {
        if (f.startsWith("src/pages/") && f.endsWith(".tsx") && PAGE_INTERACTION_RE.test(cleanSrc)) {
          errors.push(`[페이지 임의 제외 불가] ${f}`);
        } else if (f.startsWith("src/components/") && f.endsWith(".tsx") && COMP_SIDE_EFFECT_RE.test(cleanSrc)) {
          errors.push(`[컴포넌트 임의 제외 불가] ${f}`);
        }
      }
      excludedCount += 1;
    } else {
      pendingCount += 1;
      if (!ALLOW_PENDING) {
        errors.push(`[미점검] ${f}`);
      }
    }
  }

  for (const k of manifestKeys) {
    if (!diskSet.has(k)) {
      warnings.push(`[매니페스트 잔여 항목] 디스크에 없는 파일: ${k}`);
    }
  }

  console.log(
    `[매니페스트] 전체 ${diskFiles.length} | 계측 완료 ${doneCount} | 제외 ${excludedCount} | 자동 제외 ${autoExcludedCount} | 미점검 ${pendingCount}`,
  );
}

// 2. 라우트 매핑 검사 (리터럴 경로 + ROUTES.* 참조 경로)
const pageMapSrc = fs.readFileSync(PAGE_MAP_PATH, "utf8");
const mappedPatterns = new Set();
for (const m of pageMapSrc.matchAll(/entry\(\s*"([^"]+)"/g)) {
  mappedPatterns.add(m[1]);
}
const routesSrc = fs.readFileSync(ROUTES_PATH, "utf8");
const routesObjMatch = routesSrc.match(/export const ROUTES = (\{[\s\S]*?\}) as const;/);
const routeValueByPath = new Map();
if (routesObjMatch) {
  const lines = routesObjMatch[1].split(/\r?\n/);
  const stack = [];
  for (const line of lines) {
    const openMatch = line.match(/^\s*(\w+):\s*\{/);
    if (openMatch) {
      stack.push(openMatch[1]);
      continue;
    }
    if (/^\s*\},?\s*$/.test(line)) {
      stack.pop();
      continue;
    }
    const strMatch = line.match(/^\s*(\w+):\s*"(\/[^"]*)"/);
    if (strMatch) {
      const fullKey = ["ROUTES", ...stack, strMatch[1]].join(".");
      routeValueByPath.set(fullKey, strMatch[2]);
    }
  }
}
const routerSrc = fs.readFileSync(ROUTER_PATH, "utf8");
const literalPaths = new Set();
for (const m of routerSrc.matchAll(/path:\s*"(\/[^"]+)"/g)) {
  literalPaths.add(m[1]);
}
for (const m of routerSrc.matchAll(/path:\s*(ROUTES(?:\.\w+)+)/g)) {
  const resolved = routeValueByPath.get(m[1]);
  if (resolved) literalPaths.add(resolved);
}
for (const lp of literalPaths) {
  if (!mappedPatterns.has(lp)) {
    errors.push(`[라우트 매핑 누락] mixpanelPageMap.ts에 "${lp}" 없음`);
  }
}

// 3. 한국어 이벤트명 검사 (src/utils/mixpanel.ts + src/** 직접 trackEvent 호출)
const hasHangul = (s) => /[가-힣]/.test(s);
const allSrcFiles = walkSourceFiles(path.join(ROOT, "src"));
const mixpanelSrc = fs.readFileSync(MIXPANEL_PATH, "utf8");

for (const m of mixpanelSrc.matchAll(/trackEvent\(\s*(["'`])([^"'`]+)\1/g)) {
  const eventName = m[2];
  if (!hasHangul(eventName)) {
    errors.push(`[영문 이벤트명] src/utils/mixpanel.ts: "${eventName}"`);
  }
}

// 4. src/utils/mixpanel.ts 속성 키 한국어 검사
// trackEvent("이벤트명", { ... })의 두 번째 인자(최상위 키)만 정확히 추출한다.
const ENGLISH_PROP_KEY_ALLOW = new Set(["$user_id"]);
const mixpanelTrackIdx = mixpanelSrc.indexOf("export const mixpanelTrack");
const trackSection = mixpanelTrackIdx >= 0 ? mixpanelSrc.slice(mixpanelTrackIdx) : "";
for (const m of trackSection.matchAll(/trackEvent\(\s*(?:["'`][^"'`]*["'`]|`[^`]*`|[^,]+)\s*,\s*\{([^{}]*)\}/g)) {
  const body = m[1];
  for (const km of body.matchAll(/(?:^|[,{\n]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)) {
    const key = km[1];
    if (ENGLISH_PROP_KEY_ALLOW.has(key)) continue;
    // buildBridgeDebugProps 인자 키는 실제 Mixpanel 속성이 아니므로 제외
    const helperKeys = new Set([
      "bridgeAction",
      "stage",
      "errorCode",
      "httpStatus",
      "axiosCode",
      "errorMessage",
      "durationMs",
      "isTimeout",
      "timeoutMs",
      "retryCount",
      "hasPortalConsent",
      "isBridgeAvailable",
      "extra",
    ]);
    if (helperKeys.has(key)) continue;
    errors.push(`[영문 속성 키] src/utils/mixpanel.ts: "${key}"`);
  }
}

// 5. 중복 trackPageView 호출 & 직접 trackEvent 영문 검사 & PII 검사
const PII_PATTERN = /\b(password|passwd|accessToken|refreshToken|residentRegistrationNumber|rrn)\b/i;

for (const rel of allSrcFiles) {
  const full = path.join(ROOT, rel);
  const content = fs.readFileSync(full, "utf8");

  // 중복 trackPageView
  if (rel !== "src/layout/RootLayout.tsx" && rel !== "src/utils/mixpanel.ts") {
    if (/\btrackPageView\s*\(/.test(content)) {
      errors.push(`[중복 trackPageView] ${rel}`);
    }
  }

  // 다른 파일에서 직접 trackEvent 호출 시 한국어 이벤트명·속성 키 체크
  if (rel !== "src/utils/mixpanel.ts") {
    for (const m of content.matchAll(/\btrackEvent\(\s*(["'`])([^"'`]+)\1/g)) {
      if (!hasHangul(m[2])) {
        errors.push(`[영문 직접 trackEvent] ${rel}: "${m[2]}"`);
      }
    }
    for (const m of content.matchAll(/\btrackEvent\(\s*(?:["'`][^"'`]*["'`]|[^,]+)\s*,\s*\{([^{}]*)\}/g)) {
      for (const km of m[1].matchAll(/(?:^|[,{\n]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/gm)) {
        if (!ENGLISH_PROP_KEY_ALLOW.has(km[1])) {
          errors.push(`[영문 직접 속성 키] ${rel}: "${km[1]}"`);
        }
      }
    }
  }

  // PII 변수 직접 전달 검사
  for (const m of content.matchAll(/\b(?:trackEvent|mixpanelTrack\.\w+)\s*\(([^;]{0,240})\)/g)) {
    const argSnippet = m[1];
    if (PII_PATTERN.test(argSnippet)) {
      // sanitizeErrorMessage 또는 length 체크는 허용
      if (!/Length|length|has[A-Z]|sanitize/i.test(argSnippet)) {
        errors.push(`[PII 위험] ${rel}: ${argSnippet.replace(/\s+/g, " ").slice(0, 120)}`);
      }
    }
  }
}

// 6. mixpanel.ts 순환 참조(TDZ) 금지 import 검사
const FORBIDDEN_IMPORTS = [
  /from\s+["'][^"']*useUserStore["']/,
  /from\s+["'][^"']*bridgeChannel["']/,
  /from\s+["'][^"']*appBridgeAdapter["']/,
  /from\s+["'][^"']*getMobilePlatform["']/,
  /from\s+["']@\/apis\//,
];
for (const re of FORBIDDEN_IMPORTS) {
  if (re.test(mixpanelSrc)) {
    errors.push(`[순환 참조 위험] src/utils/mixpanel.ts가 금지 모듈 import: ${re}`);
  }
}

if (warnings.length > 0) {
  console.log(`\n경고 ${warnings.length}건:`);
  for (const w of warnings) console.log(`  - ${w}`);
}

if (errors.length > 0) {
  console.error(`\n감사 실패: 오류 ${errors.length}건`);
  for (const e of errors.slice(0, 200)) console.error(`  - ${e}`);
  if (errors.length > 200) {
    console.error(`  ... 외 ${errors.length - 200}건`);
  }
  process.exit(1);
}

console.log("\n감사 통과: 오류 0건");
