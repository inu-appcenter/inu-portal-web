import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const args = process.argv.slice(2);
const baseIdx = args.indexOf("--base");
const baseRef = baseIdx !== -1 && args[baseIdx + 1] ? args[baseIdx + 1] : "origin/dev";
const isStrict = args.includes("--strict");
const isCi = Boolean(process.env.CI);

function gitLines(gitArgs) {
  try {
    const out = execFileSync("git", gitArgs, { encoding: "utf8" });
    return out
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

const fileSet = new Set(
  gitLines(["diff", "--name-only", "--diff-filter=ACMR", `${baseRef}...HEAD`]),
);

if (!isCi) {
  for (const f of gitLines(["diff", "--name-only", "--diff-filter=ACMR"])) {
    fileSet.add(f);
  }
  for (const f of gitLines(["diff", "--cached", "--name-only", "--diff-filter=ACMR"])) {
    fileSet.add(f);
  }
  for (const f of gitLines(["ls-files", "--others", "--exclude-standard"])) {
    fileSet.add(f);
  }
}

const targets = [...fileSet].filter((file) => {
  if (!/\.(ts|tsx)$/.test(file)) return false;
  if (file.startsWith("packages/intip-bridge/")) return false;
  return existsSync(file);
});

if (targets.length === 0) {
  console.log("[lint:changed] 검사할 변경 .ts/.tsx 파일이 없습니다.");
  process.exit(0);
}

console.log(`[lint:changed] ${targets.length}개 파일 검사 (base: ${baseRef})`);

const eslintArgs = isStrict
  ? ["eslint", "--report-unused-disable-directives", "--max-warnings", "0", ...targets]
  : ["eslint", "--report-unused-disable-directives", "--quiet", ...targets];

const npxCmd = process.platform === "win32" ? "npx.cmd" : "npx";
const result = spawnSync(
  npxCmd,
  eslintArgs,
  { stdio: "inherit", shell: process.platform === "win32" },
);

process.exit(result.status ?? 1);
