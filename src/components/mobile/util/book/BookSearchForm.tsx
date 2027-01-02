import { useState } from "react";
import { showAlert } from "@/stores/useDialogStore";
import { useNavigate } from "react-router-dom";

import FloatingSearchBar from "@/components/mobile/common/FloatingSearchBar";
import { trackEvent } from "@/utils/mixpanel";

export default function BookSearchForm() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  const handleSearch = (targetQuery?: string) => {
    const q = (targetQuery ?? query).trim();
    if (q.length < 2) {
      void showAlert("검색어는 두 글자 이상 입력해 주세요.");
      return;
    }

    trackEvent("[벼룩시장] 도서 검색 실행", { 검색어_길이: q.length });
    navigate(`/home/util?type=book&search=${encodeURIComponent(q)}`);
  };

  return (
    <FloatingSearchBar
      value={query}
      onChange={setQuery}
      onSubmit={() => handleSearch()}
      onSearch={(q) => handleSearch(q)}
      placeholder="검색어를 입력해주세요"
      isActive={true}
      disableCollapse={true}
      disableHistory={true}
    />
  );
}
