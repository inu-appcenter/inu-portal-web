import { useEffect } from "react";
import type { Swiper as SwiperClass } from "swiper";

/**
 * autoHeight 스와이퍼의 높이를 슬라이드 내용에 계속 맞춘다.
 * 스와이퍼는 슬라이드를 넘길 때만 높이를 다시 재서, 그 사이 내용이 길어지면
 * (데이터·이미지 로드, 접힌 영역 펼치기) 아래쪽이 잘린다.
 */
export function useSwiperAutoHeight(
  swiper: SwiperClass | null,
  slideCount: number,
) {
  useEffect(() => {
    if (!swiper || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (!swiper.destroyed) {
        swiper.updateAutoHeight(0);
      }
    });
    swiper.slides.forEach((slide) => {
      if (slide.firstElementChild) {
        observer.observe(slide.firstElementChild);
      }
    });
    return () => observer.disconnect();
  }, [swiper, slideCount]);
}
