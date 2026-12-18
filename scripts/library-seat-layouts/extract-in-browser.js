// 도서관 홈페이지(로그인 상태) 열람실 화면에서 브라우저 콘솔로 실행한다.
// 예: https://lib.inu.ac.kr/library-services/smuf/reading-rooms/7
// 결과는 localStorage["__lay_<열람실 id>"]에 남는다. 열람실마다 실행한 뒤 모아서
// layouts.json 형식({ "<id>": {w,h,bg,bgPos,size,seats,deco} })으로 저장한다.
// 다 쓰고 나면 localStorage의 __lay_* 키를 지운다.
const id = location.pathname.split("/").pop();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let m;
for (let i = 0; i < 90; i++) {
  m = document.querySelector(`.ikc-seat-map${id}`);
  if (m && m.querySelectorAll("ik-seat button").length) break;
  await sleep(300);
}
await sleep(500);
if (!m) throw new Error(`no map ${id}`);

const mr = m.getBoundingClientRect();
const cs = getComputedStyle(m);

// 좌석: 회전 전 좌상단(x,y)·크기(w,h)·회전(도). 회전은 조상 요소의 transform까지 더한다.
const seatRows = [...m.querySelectorAll("ik-seat")].map((el) => {
  const b = el.querySelector("button") || el;
  let angle = 0;
  for (let n = b; n && n !== m; n = n.parentElement) {
    const t = getComputedStyle(n).transform;
    if (t && t !== "none") {
      const mx = new DOMMatrix(t);
      angle += Math.round((Math.atan2(mx.b, mx.a) * 180) / Math.PI);
    }
  }
  const r = b.getBoundingClientRect();
  const w = b.offsetWidth;
  const h = b.offsetHeight;
  const x = Math.round(r.left + r.width / 2 - mr.left - w / 2);
  const y = Math.round(r.top + r.height / 2 - mr.top - h / 2);
  return [(b.textContent || "").trim(), x, y, w, h, angle];
});

// 가장 흔한 좌석 크기는 size로 빼고, 다른 좌석만 w,h(,회전)을 남긴다.
const count = {};
seatRows.forEach(
  (s) => (count[`${s[3]}x${s[4]}`] = (count[`${s[3]}x${s[4]}`] || 0) + 1),
);
const size = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
const seats = seatRows
  .map(([code, x, y, w, h, angle]) => {
    if (angle) return `${code},${x},${y},${w},${h},${angle}`;
    return `${w}x${h}` === size
      ? `${code},${x},${y}`
      : `${code},${x},${y},${w},${h}`;
  })
  .join(";");

// 기둥·벽·구역: 좌석이 아닌 요소 중 배경·테두리·글자가 있는 것
const deco = [...m.querySelectorAll("*")]
  .filter((e) => !e.closest("ik-seat"))
  .map((e) => {
    const s = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    const border = [
      s.borderTopWidth,
      s.borderRightWidth,
      s.borderBottomWidth,
      s.borderLeftWidth,
    ];
    const visible =
      s.backgroundColor !== "rgba(0, 0, 0, 0)" ||
      s.backgroundImage !== "none" ||
      border.some((b) => parseFloat(b) > 0) ||
      (e.textContent.trim() && !e.children.length);
    if (!visible || !r.width || !r.height) return null;
    return [
      e.className.toString().slice(0, 40),
      Math.round(r.left - mr.left),
      Math.round(r.top - mr.top),
      Math.round(r.width),
      Math.round(r.height),
      s.backgroundColor,
      s.backgroundImage === "none" ? "" : s.backgroundImage.slice(0, 80),
      border.join(" "),
      s.borderTopColor,
      e.children.length ? "" : e.textContent.trim().slice(0, 30),
      s.transform === "none" ? "" : s.transform,
    ];
  })
  .filter(Boolean);

const bg =
  cs.backgroundImage === "none"
    ? ""
    : cs.backgroundImage
        .replace(/^url\("https:\/\/lib\.inu\.ac\.kr/, "")
        .replace(/"\)$/, "");
const layout = {
  w: Math.round(m.scrollWidth),
  h: Math.round(m.scrollHeight),
  bg,
  bgPos: cs.backgroundPosition,
  size,
  seats,
  deco,
};
localStorage.setItem(`__lay_${id}`, JSON.stringify(layout));
console.log(id, seatRows.length, "seats");
