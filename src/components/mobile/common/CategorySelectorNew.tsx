import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styled from "styled-components";
import { resetScrollToTop } from "@/utils/scroll";
import { trackEvent } from "@/utils/mixpanel";

interface CategoryOption {
  label: string;
  value?: string;
  count?: number;
}

interface CategorySelectorNewProps {
  categories: Array<string | CategoryOption>;
  selectedCategory?: string;
  queryParam?: string;
  paramsToReset?: string[];
  onSelectCategory?: (category: string) => void;
}

export default function CategorySelectorNew({
  categories,
  selectedCategory,
  queryParam = "category",
  paramsToReset = ["search"],
  onSelectCategory,
}: CategorySelectorNewProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const activeItemRef = useRef<HTMLDivElement | null>(null);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] = useState(false);

  const normalizedCategories = useMemo(
    () =>
      categories.map((category) =>
        typeof category === "string"
          ? { label: category, value: category, count: undefined }
          : {
            label: category.label,
            value: category.value ?? category.label,
            count: category.count,
          },
      ),
    [categories],
  );

  useLayoutEffect(() => {
    const element = scrollAreaRef.current;
    if (!element) return;

    const updateOverflow = () => {
      const { scrollWidth, clientWidth } = element;
      const isOverflowing = scrollWidth > clientWidth + 1;
      setHasHorizontalOverflow(isOverflowing);
    };

    const handle = requestAnimationFrame(updateOverflow);

    const observer = new ResizeObserver(() => {
      updateOverflow();
    });

    observer.observe(element);
    window.addEventListener("resize", updateOverflow);

    return () => {
      cancelAnimationFrame(handle);
      observer.disconnect();
      window.removeEventListener("resize", updateOverflow);
    };
  }, [normalizedCategories]);

  // 활성 탭이 화면 밖에 있거나 가려져 있을 때 부드럽게 화면에 보여지도록 스크롤 이동
  useEffect(() => {
    if (activeItemRef.current) {
      activeItemRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [selectedCategory]);

  const handleClickCategory = (category: string) => {
    if (category !== selectedCategory) {
      trackEvent("[공통] 카테고리 탭 선택", {
        카테고리: category,
        경로: location.pathname,
      });
      resetScrollToTop();
    }
    onSelectCategory?.(category);
    const params = new URLSearchParams(location.search);
    paramsToReset.forEach((paramKey) => params.delete(paramKey));
    params.set(queryParam, category);
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  };

  return (
    <CategorySelectorWrapper>
      <CategoryScrollArea
        ref={scrollAreaRef}
        $hasHorizontalOverflow={hasHorizontalOverflow}
      >
        {normalizedCategories.map((category, index) => {
          const isSelected = selectedCategory === category.value;
          return (
            <FillItem
              key={index}
              ref={isSelected ? activeItemRef : undefined}
              $selected={isSelected}
              onClick={() => handleClickCategory(category.value)}
            >
              <div>
                {category.label}
                {category.count !== undefined && (
                  <Count $selected={isSelected}>
                    {category.count}
                  </Count>
                )}
              </div>
            </FillItem>
          );
        })}
      </CategoryScrollArea>
    </CategorySelectorWrapper>
  );
}

const CategorySelectorWrapper = styled.div`
  width: 100%;
  overflow: hidden;
`;

const CategoryScrollArea = styled.div<{ $hasHorizontalOverflow: boolean }>`
  display: flex;
  flex-direction: row;
  // gap: 6px;
  width: 100%;
  box-sizing: border-box;
  -webkit-overflow-scrolling: touch;

  overflow-x: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow ? "auto" : "hidden"};

  /* 스크롤 시에만 우측 여백 확보 */
  padding: 0;
  padding-right: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow ? "24px" : "0px"};

  mask-image: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow
      ? `linear-gradient(to right, rgb(0, 0, 0) 85%, transparent 100%)`
      : "none"};
  -webkit-mask-image: ${({ $hasHorizontalOverflow }) =>
    $hasHorizontalOverflow
      ? `linear-gradient(to right, rgb(0, 0, 0) 85%, transparent 100%)`
      : "none"};

  &::-webkit-scrollbar {
    display: none;
  }
`;

const FillItem = styled.div<{ $selected: boolean }>`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  border-radius: 100px;
  padding: 12px 16px;
  font-size: 14px;
  font-weight: ${({ $selected }) => ($selected ? "600" : "500")};
  background: ${({ $selected }) => ($selected ? "var(--interactive-primary)" : "transparent")};
  color: ${({ $selected }) => ($selected ? "var(--text-on-brand)" : "var(--gray-700)")};
  cursor: pointer;
  white-space: nowrap;
  box-sizing: border-box;
`;

const Count = styled.span<{ $selected: boolean }>`
  margin-left: 4px;
  font-size: 12px;
  font-weight: 600;
  color: ${({ $selected }) => ($selected ? "var(--text-on-brand)" : "var(--interactive-primary)")};
  opacity: ${({ $selected }) => ($selected ? 0.9 : 1)};
`;
