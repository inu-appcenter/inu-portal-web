# 도서관 좌석 배치도 데이터

도서관 좌석 API(`/pyxis-api/1/api/rooms/{id}/seats`)는 좌석 코드와 상태만 주고 위치는 주지 않는다.
위치는 도서관 홈페이지 프런트엔드에 열람실별 CSS로 하드코딩돼 있어서, 렌더된 화면에서 잰다.

- `layouts.json`: 잰 원본. 열람실 id → `{w,h,bg,size,seats,deco}`
- `build.mjs`: `layouts.json` → `src/components/mobile/library/seatMap/seatMapLayouts.ts`
- `extract-in-browser.js`: 한 열람실을 재는 콘솔 스크립트

## 좌석 배치가 바뀌었을 때

1. 도서관 홈페이지에 로그인하고 바뀐 열람실 화면(`/library-services/smuf/reading-rooms/<id>`)을 연다.
2. 콘솔에서 `extract-in-browser.js`를 실행한다. 결과는 `localStorage["__lay_<id>"]`에 남는다.
3. 그 값으로 `layouts.json`의 해당 열람실 항목을 바꾼다. 새 열람실이면 `build.mjs`의 `ROOMS`에도 추가한다.
4. `node scripts/library-seat-layouts/build.mjs scripts/library-seat-layouts/layouts.json src/components/mobile/library/seatMap/seatMapLayouts.ts`
5. 평면도 배경(`bg-*.jpg`)이 바뀌었으면 `src/resources/assets/illustrations/library/`의 webp도 바꾼다.

배치에 없는 좌석이 20% 이상이면 앱은 배치도 대신 기존 좌석 목록을 보여준다(`SeatPickerSheet`의 `MIN_LAYOUT_COVERAGE`).
