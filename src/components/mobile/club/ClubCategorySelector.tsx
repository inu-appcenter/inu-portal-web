import React, { useEffect, useState } from "react";
import styled from "styled-components";
import FontelloIcon from "@/components/common/Icon";
import { useLocation, useNavigate } from "react-router-dom";
import { trackEvent } from "@/utils/mixpanel";

export default function ClubCategorySelector() {
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState("전체");
  const [isOpen, setIsOpen] = useState(false);

  const clubCategories = [
    "전체",
    "교양학술",
    "문화",
    "봉사",
    "종교",
    "체육",
    "취미·전시",
  ];

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    setSelectedCategory(params.get("category") || "전체");
  }, [location.search]);

  const handleClickCategory = (category: string) => {
    trackEvent("[동아리] 카테고리 필터 변경", { 카테고리: category });
    const params = new URLSearchParams(location.search);
    params.delete("search");
    params.set("category", category);
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    setIsOpen(false);
  };

  return (
    <CategorySelectorWrapper onClick={() => setIsOpen(!isOpen)}>
      {isOpen ? (
        <DropdownOptions>
          {clubCategories.map((category, index) => (
            <React.Fragment key={category}>
              <DropdownOption onClick={() => handleClickCategory(category)}>
                <div>{category}</div>
              </DropdownOption>
              {index < clubCategories.length - 1 && <DropdownOptionLine />}
            </React.Fragment>
          ))}
        </DropdownOptions>
      ) : (
        <Dropdown>
          <div>{selectedCategory || "카테고리 선택"}</div>
          <DropdownImg name="chevron-down" size={8} />
        </Dropdown>
      )}
    </CategorySelectorWrapper>
  );
}

const CategorySelectorWrapper = styled.div`
  font-size: 11px;
  font-weight: 300;
  width: 112px;
  height: 32px;
  position: relative;
`;

const Dropdown = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-around;
  height: 32px;
  border-radius: 100px;
  background: linear-gradient(
    180deg,
    var(--bg-base) -21.86%,
    rgb(213, 228, 247) 100%,
    rgb(170, 201, 238) 100%
  );
`;

const DropdownImg = styled(FontelloIcon)`
  color: var(--text-tertiary);
`;

const DropdownOptions = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 15px;
  padding-bottom: 15px;

  position: absolute;
  top: 0; /* Dropdown과 같은 위치로 설정 */
  left: 0;
  right: 0;
  border-radius: 16px;
  background: linear-gradient(
    180deg,
    var(--bg-base) -21.86%,
    rgb(213, 228, 247) 100%,
    rgb(170, 201, 238) 100%
  );
  z-index: 10;
  overflow-y: scroll;

  max-height: 250px;
  gap: 10px;
`;

const DropdownOption = styled.div`
  width: 100%;
  text-align: center;

  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 10px;
`;

const DropdownOptionLine = styled.div`
  height: 1px;
  width: 80%;
  background-color: var(--border-default);
`;
