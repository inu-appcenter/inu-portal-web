// 도서관 홈페이지에서 잰 좌석 배치(layouts.json)를 seatMapLayouts.ts로 바꾼다.
// 사용법은 같은 폴더 README.md 참고.
import { readFileSync, writeFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error(
    "usage: node build.mjs layouts.json src/components/mobile/library/seatMap/seatMapLayouts.ts",
  );
  process.exit(1);
}

const ROOMS = [
  [1, "제1열람실"],
  [2, "제2열람실"],
  [3, "제3열람실"],
  [4, "제1노트북실"],
  [124, "제3노트북실"],
  [5, "ICT라운지 (이룸관B1F)"],
  [107, "힐링존"],
  [6, "오픈/포커스라운지 (이룸관2F)"],
  [7, "오픈라운지 (이룸관3F)"],
  [51, "영상제작실"],
  [108, "인포메이션라운지 (1F)"],
  [109, "미디어라운지PC존(1F)"],
  [110, "미디어라운지(1F)"],
  [111, "연속간행물실(2F)"],
];
const FLOOR_PLANS = { "bg-bf.jpg": "bf", "bg-2f.jpg": "2f", "bg-3f.jpg": "3f" };

const data = JSON.parse(readFileSync(input, "utf8"));

function shapeKind([cls, , , , , bg, , border, , text]) {
  if (cls.includes("ikc-pillar")) return "pillar";
  if (cls.includes("ikc-round")) return "round";
  if (cls.includes("ikc-area")) return "zone";
  if (bg !== "rgba(0, 0, 0, 0)") return "zone";
  if (border !== "0px 0px 0px 0px") return "wall";
  if (text) return "label";
  return null;
}

const lines = [
  "/* 자동 생성 파일: 직접 고치지 말 것. scripts/library-seat-layouts/README.md 참고. */",
  'import type { LibraryRoomLayoutSource } from "./seatMapTypes";',
  "",
  "/**",
  " * 학산도서관 열람실 좌석 배치(px). 도서관 홈페이지(lib.inu.ac.kr) 열람실 화면에서",
  " * 렌더된 좌석 버튼·기둥·벽 위치를 잰 값이다.",
  ' * seats: "좌석코드,x,y[,w,h[,회전]];…" — w,h가 없으면 seatWidth/seatHeight. 좌표는 회전 전 좌상단.',
  " */",
  "export const LIBRARY_ROOM_LAYOUTS: Record<number, LibraryRoomLayoutSource> = {",
];

for (const [id, name] of ROOMS) {
  const room = data[id];
  if (!room) throw new Error(`열람실 ${id} 데이터가 없다`);
  const [sw, sh] = room.size.split("x").map(Number);
  const seats = room.seats.split(";").map((s) => {
    const [code, x, y, w, h, r] = s.split(",");
    return {
      code,
      x: +x,
      y: +y,
      w: w ? +w : sw,
      h: h ? +h : sh,
      r: r ? +r : 0,
    };
  });
  const shapes = room.deco
    .map((d) => {
      const kind = shapeKind(d);
      if (!kind) return null;
      const shape = { kind, x: d[1], y: d[2], w: d[3], h: d[4] };
      if (d[9]) shape.label = d[9];
      return shape;
    })
    .filter(Boolean);

  // 기둥이 맵 밖(음수 좌표)에 걸친 열람실이 있어 전체를 안쪽으로 민다.
  const dx = -Math.min(0, ...seats.map((s) => s.x), ...shapes.map((s) => s.x));
  const dy = -Math.min(0, ...seats.map((s) => s.y), ...shapes.map((s) => s.y));
  seats.forEach((s) => {
    s.x += dx;
    s.y += dy;
  });
  shapes.forEach((s) => {
    s.x += dx;
    s.y += dy;
  });
  const width = Math.max(
    room.w + dx,
    ...seats.map((s) => s.x + s.w),
    ...shapes.map((s) => s.x + s.w),
  );
  const height = Math.max(
    room.h + dy,
    ...seats.map((s) => s.y + s.h),
    ...shapes.map((s) => s.y + s.h),
  );
  const floorPlan = room.bg ? FLOOR_PLANS[room.bg.split("/").pop()] : null;
  const encoded = seats
    .map((s) => {
      const base = `${s.code},${s.x},${s.y}`;
      if (s.r) return `${base},${s.w},${s.h},${s.r}`;
      return s.w !== sw || s.h !== sh ? `${base},${s.w},${s.h}` : base;
    })
    .join(";");

  lines.push(`  // ${name}`, `  ${id}: {`);
  lines.push(`    width: ${width},`, `    height: ${height},`);
  lines.push(`    seatWidth: ${sw},`, `    seatHeight: ${sh},`);
  if (floorPlan)
    lines.push(`    floorPlan: { key: "${floorPlan}", x: ${dx}, y: ${dy} },`);
  lines.push(`    shapes: ${JSON.stringify(shapes)},`);
  lines.push(`    seats:`, `      "${encoded}",`, "  },");
}
lines.push("};", "");
writeFileSync(output, lines.join("\n"));
console.log(`wrote ${ROOMS.length} rooms → ${output}`);
