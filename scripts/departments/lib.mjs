// 학과 대조에 쓰는 순수 함수. 네트워크와 파일 쓰기는 check.mjs에만 둔다.
import ts from "typescript";
import {
  CODE_ONLY_ALLOWED,
  COLLEGE_ALIASES,
  DEPARTMENT_ALIASES,
  HOMEPAGE_ONLY_ALLOWED,
  MIN_COLLEGES,
  MIN_DEPARTMENTS,
} from "./config.mjs";

export const HOMEPAGE_ORIGIN = "https://www.inu.ac.kr";

// ---------------------------------------------------------------- 추출

const stripComments = (html) => html.replace(/<!--[\s\S]*?-->/g, "");

const toText = (html) =>
  html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const getAttr = (tag, name) =>
  toText(tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? "");

const toAbsoluteUrl = (href) =>
  href ? new URL(href, HOMEPAGE_ORIGIN).href : null;

/**
 * 단과대·학과 목록 페이지(602)에서 단과대별 학과를 뽑는다.
 *
 * 단과대 상세 URL은 제목 링크가 아니라 "OO대학 소개" 링크에서 읽는다.
 * 융합자유전공대학은 제목 링크가 생명과학기술대학(819)으로 잘못 걸려 있다.
 */
export const parseCollegeList = (html) =>
  stripComments(html)
    .split(/<div\s[^>]*class="[^"]*\bmajor-type-box3\b[^"]*"[^>]*>/)
    .slice(1)
    .map((block) => {
      const name = toText(
        block.match(/<h2\s[^>]*class="title"[^>]*>([\s\S]*?)<\/h2>/)?.[1] ?? "",
      );
      // 마지막 블록 뒤에는 푸터 링크가 이어지므로 link-wrap의 첫 ul까지만 본다.
      const list =
        block.match(/class="link-wrap"[^>]*>\s*<ul[^>]*>([\s\S]*?)<\/ul>/)?.[1] ??
        "";
      const items = [...list.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)]
        .map(([, item]) => {
          const link = item.match(
            /(<a\s[^>]*class="link-style2"[^>]*>)([\s\S]*?)<\/a>/,
          );
          const home = item.match(/<a\s[^>]*class="go-home"[^>]*>/)?.[0];
          return {
            name: toText(link?.[2] ?? ""),
            detailUrl: toAbsoluteUrl(link && getAttr(link[1], "href")),
            homepageUrl: toAbsoluteUrl(home && getAttr(home, "href")),
          };
        })
        .filter((item) => item.name);

      const intro = items.find(
        (item) => item.name === name || item.name === `${name} 소개`,
      );
      const rest = items.filter((item) => item !== intro);

      return {
        name,
        detailUrl: intro?.detailUrl ?? null,
        homepageUrl: intro?.homepageUrl ?? null,
        // 법학부처럼 하위 항목이 없는 독립학부는 자기 자신이 학과다.
        departments:
          rest.length === 0 && intro?.name === name ? [{ ...intro }] : rest,
      };
    });

/** 단과대 상세 페이지 상단 탭. 첫 탭은 "OO대학 전체"다. */
export const parseDetailTabs = (html) =>
  [...stripComments(html).matchAll(/<a\s[^>]*id="tab_k2wiz_GNB_\d+"[^>]*>/g)].map(
    ([tag]) => ({
      name: getAttr(tag, "title").replace(/ (전체|새창)$/, ""),
      detailUrl: toAbsoluteUrl(getAttr(tag, "href")),
      isCollege: getAttr(tag, "title").endsWith(" 전체"),
    }),
  );

/**
 * 상세 탭의 표기를 detailName으로 붙인다(두 페이지의 표기가 다르다).
 * 탭과 목록의 학과 구성이 다르면 그 내용을 문장으로 돌려준다.
 */
export const attachDetailNames = (college, tabs) => {
  const notes = [];
  const collegeTab = tabs.find((tab) => tab.isCollege);
  const tabDepartments = tabs.filter((tab) => !tab.isCollege);
  const matched = new Set();

  const departments = college.departments.map((department) => {
    const tab = tabDepartments.find(
      (item) =>
        item.detailUrl === department.detailUrl || item.name === department.name,
    );
    if (tab) matched.add(tab);
    else if (tabs.length > 0)
      notes.push(`${college.name}: 상세 탭에 "${department.name}"이(가) 없음`);
    return { ...department, detailName: tab?.name ?? null };
  });
  tabDepartments
    .filter((tab) => !matched.has(tab))
    .forEach((tab) =>
      notes.push(`${college.name}: 상세 탭에만 "${tab.name}"이(가) 있음`),
    );

  return {
    college: { ...college, detailName: collegeTab?.name ?? null, departments },
    notes,
  };
};

/** 비정상적으로 적거나 빈 값이 섞인 결과를 막는다. 문제가 있으면 던진다. */
export const assertPlausible = (colleges) => {
  const total = colleges.reduce((sum, item) => sum + item.departments.length, 0);
  const problems = [];
  if (colleges.length < MIN_COLLEGES)
    problems.push(`단과대 ${colleges.length}개 (최소 ${MIN_COLLEGES}개)`);
  if (total < MIN_DEPARTMENTS)
    problems.push(`학과 ${total}개 (최소 ${MIN_DEPARTMENTS}개)`);
  colleges.forEach((college, index) => {
    if (!college.name) problems.push(`${index + 1}번째 블록에 단과대명이 없음`);
    if (!college.detailUrl)
      problems.push(`${college.name || index + 1}: 상세 URL이 없음`);
    if (college.departments.length === 0)
      problems.push(`${college.name || index + 1}: 학과가 없음`);
  });
  if (problems.length > 0)
    throw new Error(
      `홈페이지 구조가 바뀐 것 같습니다.\n  - ${problems.join("\n  - ")}`,
    );
};

// ---------------------------------------------------------------- 코드 읽기

const evaluateLiteral = (node) => {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node))
    return evaluateLiteral(node.expression);
  if (ts.isStringLiteralLike(node)) return node.text;
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(evaluateLiteral);
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(
      node.properties.map((property) => {
        if (!ts.isPropertyAssignment(property))
          throw new Error(`리터럴이 아닌 속성: ${property.getText()}`);
        return [property.name.text, evaluateLiteral(property.initializer)];
      }),
    );
  throw new Error(`리터럴이 아닌 값: ${node.getText().slice(0, 80)}`);
};

/** TS 소스에서 `const NAME = 리터럴` 값을 읽는다. 앱 코드를 실행하지 않는다. */
export const readConstLiteral = (source, name) => {
  const file = ts.createSourceFile("source.ts", source, ts.ScriptTarget.Latest, true);
  for (const statement of file.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText() === name && declaration.initializer)
        return evaluateLiteral(declaration.initializer);
    }
  }
  throw new Error(`${name} 선언을 찾지 못했습니다.`);
};

/** 서버 Java enum에서 이름과 소속을 읽는다. */
export const parseServerEnums = (collegeJava, departmentJava) => {
  const collegeNames = new Map(
    [...collegeJava.matchAll(/^\s+([A-Z_]+)\("([^"]+)",/gm)].map(
      ([, key, name]) => [key, name],
    ),
  );
  const departments = [
    ...departmentJava.matchAll(
      /^\s+[A-Z_]+\("([^"]+)",\s*(?:"([^"]+)"|null),\s*College\.([A-Z_]+)/gm,
    ),
  ].map(([, name, code, collegeKey]) => ({
    name,
    code: code ?? null,
    college: collegeNames.get(collegeKey) ?? collegeKey,
  }));
  if (collegeNames.size === 0 || departments.length === 0)
    throw new Error("서버 enum을 읽지 못했습니다. 파일 형식을 확인하세요.");
  return { collegeNames: [...collegeNames.values()], departments };
};

// ---------------------------------------------------------------- 대조

/** src/utils/departmentOptions.ts와 같은 규칙. 단, "(야)"는 별도 학과라 지우지 않는다. */
export const normalizeName = (name) =>
  name.replace(/[\s·\-()]/g, "").toLowerCase();

/** "생명과학부(생명과학전공)" → ["생명과학부", "생명과학전공"]. 괄호가 없으면 빈 배열. */
const splitParenthesized = (name) => {
  const match = name.match(/^(.+?)\s*\((.+)\)$/);
  return match ? [match[1], match[2]] : [];
};

const addToIndex = (index, name, value) => {
  const key = normalizeName(name);
  index.set(key, (index.get(key) ?? new Set()).add(value));
};

/** 목록과 상세 탭의 단과대 표기가 다르면 상세 표기(동북아국제통상물류학부)를 쓴다. */
const getCollegeLabel = (college) => college.detailName ?? college.name;

export const buildHomepageIndex = (snapshot) => {
  const colleges = new Map();
  const departments = new Map();
  snapshot.colleges.forEach((college) => {
    [college.name, college.detailName].filter(Boolean).forEach((name) =>
      [name, ...splitParenthesized(name)].forEach((part) =>
        addToIndex(colleges, part, getCollegeLabel(college)),
      ),
    );
    college.departments.forEach((department) => {
      const entry = { name: department.name, college: getCollegeLabel(college) };
      [department.name, department.detailName].filter(Boolean).forEach((name) =>
        [name, ...splitParenthesized(name)].forEach((part) =>
          addToIndex(departments, part, entry),
        ),
      );
    });
  });
  return { colleges, departments };
};

const resolveCollege = (index, name) => {
  const target = COLLEGE_ALIASES[name] ?? name;
  return [...(index.colleges.get(normalizeName(target)) ?? [])][0] ?? null;
};

const resolveDepartment = (index, name) => {
  const target = DEPARTMENT_ALIASES[name] ?? name;
  const exact = index.departments.get(normalizeName(target));
  if (exact) return { entries: [...exact], unknownParts: [] };
  // 허용 목록에 적은 이름("경제학과(야)")은 아래의 부분 일치로 추측하지 않는다.
  if (CODE_ONLY_ALLOWED[name]) return { entries: [], unknownParts: [] };

  // "옛학부명 (건설환경공학전공)"처럼 일부만 홈페이지와 같은 이름
  const parts = splitParenthesized(target);
  const known = parts.filter((part) => index.departments.has(normalizeName(part)));
  if (known.length === 0) return { entries: [], unknownParts: [] };
  return {
    entries: [...index.departments.get(normalizeName(known.at(-1)))],
    unknownParts: parts.filter((part) => !known.includes(part)),
  };
};

/**
 * 코드의 목록 하나를 홈페이지와 대조한다.
 * target: { name, entries: [{ name, college }], linked?, complete?, allowHomepageOnly? }
 *  - linked: 연계전공 목록. 홈페이지에 소속이 있는 학과가 들어 있으면 소속 불일치다.
 *  - complete: 홈페이지 학과가 모두 있어야 하는 목록.
 */
export const compareTarget = (snapshot, target) => {
  const index = buildHomepageIndex(snapshot);
  const result = {
    target: target.name,
    mismatches: [],
    homepageOnly: [],
    divisionOnly: [],
    codeOnly: [],
    renameSuspects: [],
    allowed: [],
  };
  const covered = new Set();
  const coveredByDivision = new Set();
  const key = (entry) => `${entry.college}/${entry.name}`;

  target.entries.forEach(({ name, college }) => {
    const expected = college ? resolveCollege(index, college) : null;
    if (college && !expected && !CODE_ONLY_ALLOWED[name])
      result.codeOnly.push({ name: college, college: null, kind: "단과대" });

    const { entries, unknownParts } = resolveDepartment(index, name);
    if (entries.length === 0) {
      const allowance = CODE_ONLY_ALLOWED[name];
      if (!allowance) {
        result.codeOnly.push({ name, college, kind: "학과" });
        return;
      }
      result.allowed.push({ name, reason: allowance.reason });
      if (allowance.college && allowance.college !== college)
        result.mismatches.push({
          name,
          current: college ?? "연계전공",
          homepage: `${allowance.college} (허용 목록 기준)`,
        });
      return;
    }

    entries.forEach((entry) =>
      (entries.length === 1 ? covered : coveredByDivision).add(key(entry)),
    );
    const homepageColleges = [...new Set(entries.map((entry) => entry.college))];
    if (target.linked || homepageColleges.length > 1 || homepageColleges[0] !== expected)
      result.mismatches.push({
        name,
        current: college ?? "연계전공",
        homepage: homepageColleges.join(", "),
      });
    if (unknownParts.length > 0)
      result.renameSuspects.push({
        name,
        candidates: entries.map((entry) => entry.name),
        reason: `"${unknownParts.join(", ")}"이(가) 홈페이지에 없는 표기`,
      });
  });

  if (target.complete) {
    snapshot.colleges.forEach((college) =>
      college.departments.forEach((department) => {
        const entry = { name: department.name, college: getCollegeLabel(college) };
        if (covered.has(key(entry))) return;
        if (coveredByDivision.has(key(entry))) {
          result.divisionOnly.push(entry);
          return;
        }
        const reason = target.allowHomepageOnly
          ? HOMEPAGE_ONLY_ALLOWED[department.name]
          : undefined;
        if (reason) result.allowed.push({ name: department.name, reason });
        else result.homepageOnly.push(entry);
      }),
    );
  }

  // 같은 단과대에서 한쪽에만 있는 이름이 양쪽에 있으면 이름이 바뀌었을 수 있다.
  // 짝을 짓지는 않고 사람이 확인할 후보로만 보여 준다.
  result.codeOnly
    .filter((item) => item.kind === "학과" && item.college)
    .forEach((item) => {
      const college = resolveCollege(index, item.college);
      const candidates = result.homepageOnly
        .filter((entry) => entry.college === college)
        .map((entry) => entry.name);
      if (candidates.length > 0)
        result.renameSuspects.push({
          name: item.name,
          candidates,
          reason: "같은 단과대에서 홈페이지에만 있는 학과",
        });
    });

  result.codeOnly = [
    ...new Map(result.codeOnly.map((item) => [`${item.kind}/${item.name}`, item])).values(),
  ];
  return result;
};

/** 서버로 전송되는 필터 이름 중 서버 enum에 없는 것(요청하면 400). */
export const findNamesUnknownToServer = (server, { departments, colleges }) => {
  const departmentNames = new Set(server.departments.map((item) => item.name));
  const collegeNames = new Set(server.collegeNames);
  return [
    ...departments.filter((name) => !departmentNames.has(name)),
    ...colleges.filter((name) => !collegeNames.has(name)),
  ];
};
