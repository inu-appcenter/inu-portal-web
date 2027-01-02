import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { Dispatch, SetStateAction } from "react";
import { trackEvent } from "@/utils/mixpanel";

interface Props {
  selectedType: string;
  setIsRentalAdminOpen: Dispatch<SetStateAction<boolean>>;
}

const buttons = [
  { type: "lost", label: "분실물 게시판" },
  { type: "rental", label: "물품 대여" },
  { type: "book", label: "벼룩시장" },
];

export default function MobileUtilHeader({
  selectedType,
  setIsRentalAdminOpen,
}: Props) {
  const navigate = useNavigate();

  return (
    <MobileUtilHeaderWrapper>
      {buttons.map((btn) => (
        <button
          key={btn.type}
          onClick={() => {
            trackEvent("[편의기능] 상단 탭 전환", { 탭: btn.label });
            setIsRentalAdminOpen(false);
            navigate(`/home/util?type=${btn.type}`);
          }}
          className={selectedType === btn.type ? "selected" : ""}
        >
          {btn.label}
        </button>
      ))}
    </MobileUtilHeaderWrapper>
  );
}

const MobileUtilHeaderWrapper = styled.div`
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 46px;
  color: var(--text-tertiary);
  background: var(--bg-brand);

  button {
    box-sizing: content-box;
    height: 100%;
    flex: 1;
    background-color: transparent;
    border: 0;
    font-weight: 600;
    color: var(--text-primary);
  }

  .selected {
    background: linear-gradient(180deg, rgb(109, 152, 215) 0%, rgb(14, 77, 157) 100%);
    color: var(--text-inverse);
    min-height: 46px;
  }
`;
