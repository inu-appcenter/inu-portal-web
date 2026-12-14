import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { parse } from "@babel/parser";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "..");

const ROUTES_TS = path.join(projectRoot, "src", "constants", "routes.ts");
const ROUTER_TSX = path.join(projectRoot, "src", "router.tsx");
const MANIFEST_TS = path.join(
  projectRoot,
  "src",
  "constants",
  "notificationRoutes.ts",
);

/**
 * 알림 랜딩 경로 매니페스트(src/constants/notificationRoutes.ts)와
 * 실제 라우터(src/router.tsx)가 어긋나는지 검증한다.
 *
 * router.tsx는 페이지 컴포넌트를 import하는 JSX라서 Node에서 직접 가져올 수
 * 없으므로 @babel/parser로 AST를 파싱해 경로만 추출한다. ROUTES.* 참조는
 * routes.ts의 객체 리터럴을 해석해 역참조한다.
 *
 * 검증 방향:
 *  - 라우터의 사용자 경로가 매니페스트(선택기 항목 또는 제외 목록)에 없으면
 *    실패 → 새 페이지를 추가한 PR은 선택기 목록을 함께 갱신해야 머지된다.
 *  - 반대 방향(매니페스트에만 있는 경로)은 경고만 한다. 아직 머지되지 않은
 *    다른 브랜치의 라우트를 미리 등록해둔 경우도 있기 때문이다.
 *
 * CLI(npm run verify:routes)과 vitest(src/utils/__tests__/notificationRoutes.test.ts)
 * 양쪽에서 재사용한다.
 */

function parseFile(filePath, plugins) {
  return parse(fs.readFileSync(filePath, "utf8"), {
    sourceType: "module",
    plugins,
  });
}

/** ROUTES 객체의 문자열 리프를 "TIMETABLE.EDIT" -> "/timetable/edit" 형태로 수집. */
function collectRouteConstants(objectExpr, prefix, out) {
  for (const prop of objectExpr.properties) {
    if (prop.type !== "ObjectProperty") continue;
    const key =
      prop.key.type === "Identifier"
        ? prop.key.name
        : String(prop.key.value);
    const keyPath = prefix ? `${prefix}.${key}` : key;
    if (prop.value.type === "StringLiteral") {
      out[keyPath] = prop.value.value;
    } else if (prop.value.type === "ObjectExpression") {
      collectRouteConstants(prop.value, keyPath, out);
    }
    // 화살표 함수(INVITE(code) 등)는 대응하는 *_PATTERN 상수로 등록된다 — 건너뛴다.
  }
  return out;
}

function extractRoutesConstants() {
  const ast = parseFile(ROUTES_TS, ["typescript"]);
  for (const statement of ast.program.body) {
    if (statement.type !== "ExportNamedDeclaration") continue;
    const declaration = statement.declaration;
    if (declaration?.type !== "VariableDeclaration") continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id.type !== "Identifier" || declarator.id.name !== "ROUTES") {
        continue;
      }
      const init = declarator.init?.type === "TSAsExpression"
        ? declarator.init.expression
        : declarator.init;
      if (init?.type === "ObjectExpression") {
        return collectRouteConstants(init, "", {});
      }
    }
  }
  throw new Error("routes.ts에서 `export const ROUTES = {...}`를 찾을 수 없습니다.");
}

/** MemberExpression 체인을 식별자 이름 배열로 펼친다. */
function flattenMemberExpression(node) {
  const parts = [];
  let current = node;
  while (current.type === "MemberExpression") {
    if (current.computed || current.property.type !== "Identifier") return null;
    parts.push(current.property.name);
    current = current.object;
  }
  if (current.type !== "Identifier") return null;
  parts.push(current.name);
  return parts.reverse();
}

/** 라우트 객체의 path 값(StringLiteral | ROUTES.* 참조 | 템플릿 리터럴)을 문자열로 계산. */
function evaluatePathNode(node, routeConstants) {
  if (!node) return null;
  if (node.type === "StringLiteral") return node.value;

  if (node.type === "MemberExpression") {
    const parts = flattenMemberExpression(node);
    if (!parts || parts[0] !== "ROUTES") return null;
    const value = routeConstants[parts.slice(1).join(".")];
    return value ?? null;
  }

  if (node.type === "TemplateLiteral") {
    if (node.expressions.length === 0) return null;
    let resolved = "";
    for (let i = 0; i < node.quasis.length; i += 1) {
      resolved += node.quasis[i].value.cooked ?? "";
      const expression = node.expressions[i];
      if (!expression) continue;
      const evaluated = evaluatePathNode(expression, routeConstants);
      if (evaluated == null) return null;
      resolved += evaluated;
    }
    return resolved;
  }

  return null;
}

function joinRoutePath(parentPath, childPath) {
  if (childPath.startsWith("/")) return childPath;
  if (!parentPath) return `/${childPath}`.replace(/\/{2,}/g, "/");
  const cleanParent = parentPath.endsWith("/")
    ? parentPath.slice(0, -1)
    : parentPath;
  return `${cleanParent}/${childPath}`;
}

function isNavigateRedirect(node) {
  return (
    node?.type === "JSXElement" &&
    node.openingElement.name.type === "JSXIdentifier" &&
    node.openingElement.name.name === "Navigate"
  );
}

/**
 * createBrowserRouter 트리를 순회하며 리프 페이지 경로를 추출한다.
 * children이 있는 객체는 레이아웃/부모 경로로 취급해 자기 path는 등록하지
 * 않고, index 라우트는 부모 경로를 그대로 등록한다.
 */
function walkRouteObject(node, parentPath, inventory, routeConstants) {
  const props = new Map();
  for (const prop of node.properties) {
    if (prop.type !== "ObjectProperty") continue;
    if (prop.key.type !== "Identifier") continue;
    props.set(prop.key.name, prop.value);
  }

  const declaredPath = props.has("path")
    ? evaluatePathNode(props.get("path"), routeConstants)
    : null;
  const isIndex =
    props.get("index")?.type === "BooleanLiteral" &&
    props.get("index").value === true;
  const children = props.get("children");
  const isRedirect = isNavigateRedirect(props.get("element"));

  // index 라우트와 path: "" 자식은 부모 경로 자체를 렌더링한다.
  const effectivePath =
    isIndex || declaredPath === ""
      ? parentPath
      : declaredPath != null
        ? joinRoutePath(parentPath, declaredPath)
        : null;

  if (!isRedirect && effectivePath && effectivePath !== "") {
    inventory.add(effectivePath);
  }

  if (children?.type !== "ArrayExpression") return;
  const nextParent =
    !isIndex && declaredPath && declaredPath !== ""
      ? joinRoutePath(parentPath, declaredPath)
      : parentPath;
  for (const child of children.elements) {
    if (child.type === "ObjectExpression") {
      walkRouteObject(child, nextParent, inventory, routeConstants);
    }
  }
}

/** router.tsx에서 사용자 페이지 경로 전체를 추출한다. */
export function extractRouterInventory() {
  const routeConstants = extractRoutesConstants();
  const ast = parseFile(ROUTER_TSX, ["typescript", "jsx"]);

  let routerArray = null;
  for (const statement of ast.program.body) {
    let expression = null;
    if (statement.type === "ExpressionStatement") expression = statement.expression;
    if (statement.type === "ExportDefaultDeclaration") expression = statement.declaration;
    if (statement.type === "ExportNamedDeclaration") {
      expression = statement.declaration;
    }
    const call =
      expression?.type === "CallExpression"
        ? expression
        : expression?.type === "VariableDeclaration" &&
            expression.declarations[0]?.init?.type === "CallExpression"
          ? expression.declarations[0].init
          : null;
    if (!call) continue;
    const callee = call.callee;
    if (callee.type !== "Identifier" || callee.name !== "createBrowserRouter") {
      continue;
    }
    routerArray = call.arguments[0];
    break;
  }
  if (routerArray?.type !== "ArrayExpression") {
    throw new Error("router.tsx에서 createBrowserRouter([...]) 인자를 찾을 수 없습니다.");
  }

  const inventory = new Set();
  for (const element of routerArray.elements) {
    if (element.type === "ObjectExpression") {
      walkRouteObject(element, "", inventory, routeConstants);
    }
  }
  return inventory;
}

/** 매니페스트에서 선택기 항목 경로와 제외 패턴을 AST로 추출한다. */
function extractManifest() {
  const ast = parseFile(MANIFEST_TS, ["typescript"]);
  const groups = [];
  let excluded = [];

  const readArrayVariable = (name) => {
    for (const statement of ast.program.body) {
      if (statement.type !== "ExportNamedDeclaration") continue;
      const declaration = statement.declaration;
      if (declaration?.type !== "VariableDeclaration") continue;
      for (const declarator of declaration.declarations) {
        if (declarator.id.type !== "Identifier" || declarator.id.name !== name) {
          continue;
        }
        const init = declarator.init?.type === "TSAsExpression"
          ? declarator.init.expression
          : declarator.init;
        return init?.type === "ArrayExpression" ? init : null;
      }
    }
    return null;
  };

  const groupsArray = readArrayVariable("NOTIFICATION_ROUTE_GROUPS");
  if (!groupsArray) {
    throw new Error("notificationRoutes.ts에서 NOTIFICATION_ROUTE_GROUPS를 찾을 수 없습니다.");
  }
  for (const groupNode of groupsArray.elements) {
    if (groupNode.type !== "ObjectExpression") continue;
    const entries = [];
    for (const prop of groupNode.properties) {
      if (prop.type !== "ObjectProperty" || prop.key.name !== "entries") continue;
      if (prop.value.type !== "ArrayExpression") continue;
      for (const entryNode of prop.value.elements) {
        if (entryNode.type !== "ObjectExpression") continue;
        for (const entryProp of entryNode.properties) {
          if (entryProp.type === "ObjectProperty" && entryProp.key.name === "path") {
            if (entryProp.value.type === "StringLiteral") {
              entries.push(entryProp.value.value);
            }
          }
        }
      }
    }
    groups.push(entries);
  }

  const excludedArray = readArrayVariable("NOTIFICATION_ROUTE_EXCLUDED");
  if (excludedArray) {
    excluded = excludedArray.elements
      .filter((node) => node.type === "ObjectExpression")
      .flatMap((node) =>
        node.properties
          .filter(
            (prop) =>
              prop.type === "ObjectProperty" &&
              prop.key.name === "pattern" &&
              prop.value.type === "StringLiteral",
          )
          .map((prop) => prop.value.value),
      );
  }

  return { groups, excluded };
}

function matchesPattern(routePath, pattern) {
  if (!pattern.endsWith("/*")) return routePath === pattern;
  const base = pattern.slice(0, -2);
  return routePath === base || routePath.startsWith(`${base}/`);
}

/**
 * 커버리지 검증 결과.
 * missing/duplicates/incompletePath는 CI를 실패시키고, unknown은 경고만 한다.
 */
export function checkNotificationRouteCoverage() {
  const inventory = extractRouterInventory();
  const { groups, excluded } = extractManifest();

  const manifestPaths = groups.flat();
  const duplicates = manifestPaths.filter(
    (routePath, index) => manifestPaths.indexOf(routePath) !== index,
  );

  const missing = [...inventory].filter((routePath) => {
    if (manifestPaths.includes(routePath)) return false;
    return !excluded.some((pattern) => matchesPattern(routePath, pattern));
  });

  const unknown = manifestPaths.filter((routePath) => !inventory.has(routePath));

  return {
    inventory: [...inventory].sort(),
    missing: [...new Set(missing)].sort(),
    duplicates: [...new Set(duplicates)],
    unknown: [...new Set(unknown)].sort(),
  };
}

function main() {
  const result = checkNotificationRouteCoverage();

  if (result.unknown.length > 0) {
    console.warn(
      "[알림 경로] 매니페스트에 있지만 router.tsx에 아직 없는 경로(다른 브랜치 WIP일 수 있음):",
    );
    for (const routePath of result.unknown) {
      console.warn(`  - ${routePath}`);
    }
  }

  if (result.duplicates.length > 0) {
    console.error("[알림 경로] 매니페스트에 중복된 경로:");
    for (const routePath of result.duplicates) {
      console.error(`  - ${routePath}`);
    }
  }

  if (result.missing.length > 0) {
    console.error(
      "[알림 경로] router.tsx에 있지만 선택기 매니페스트에 없는 경로 — " +
        "src/constants/notificationRoutes.ts의 알맞은 그룹에 추가하거나, " +
        "알림 대상이 아니라면 NOTIFICATION_ROUTE_EXCLUDED에 이유와 함께 등록하세요:",
    );
    for (const routePath of result.missing) {
      console.error(`  - ${routePath}`);
    }
  }

  if (result.missing.length > 0 || result.duplicates.length > 0) {
    process.exitCode = 1;
    return;
  }

  console.log(
    `[알림 경로] OK — 라우터 사용자 경로 ${result.inventory.length}개가 매니페스트와 일치합니다.`,
  );
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  main();
}
