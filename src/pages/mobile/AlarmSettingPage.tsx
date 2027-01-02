import styled from "styled-components";
import { showConfirm } from "@/stores/useDialogStore";
import { useEffect, useMemo, useState, useCallback } from "react";
import RegisteredKeywordItem from "../../components/desktop/notice/RegisteredKeywordItem.tsx";
import { Keyword } from "@/types/notices";
import {
  createKeyword,
  deleteKeyword,
  getKeywords,
  getKeywordsNotice,
  subscribeSchoolDepartment,
  subscribeKeywordsNotice,
} from "@/apis/notices";
import useUserStore from "../../stores/useUserStore.ts";
import CategorySelectorNew from "@/components/mobile/common/CategorySelectorNew.tsx";
import { useLocation } from "react-router-dom";
import { NoticeRecommendKeywords } from "@/resources/strings/NoticeRecommendKeywords";
import { useHeader } from "@/context/HeaderContext";
import Box from "@/components/common/Box";
import TitleContentArea from "@/components/desktop/common/TitleContentArea";
import Divider from "@/components/common/Divider";
import React from "react";
import Switch from "@/components/common/Switch";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { getSchoolNoticeCategories } from "@/apis/categories";
import { SOFT_CHIP_SHADOW } from "@/styles/shadows";
import { mixpanelTrack } from "@/utils/mixpanel";
import { Check } from "lucide-react";

import Skeleton from "@/components/common/Skeleton";

const ALARM_TABS = [
  { label: "학교 공지 알리미", value: "school" },
  { label: "학과 공지 알리미", value: "dept" },
];

export default function AlarmSettingPage() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const currentTab = params.get("tab") || "school";

  useEffect(() => {
    mixpanelTrack.noticeSettingTabSwitched(currentTab);
  }, [currentTab]);

  const subHeader = useMemo(
    () => (
      <CategorySelectorNew
        categories={ALARM_TABS}
        selectedCategory={currentTab}
        queryParam="tab"
      />
    ),
    [currentTab],
  );

  useHeader({
    title: "공지 알리미 설정",
    subHeader: subHeader,
    floatingSubHeader: true,
  });

  return (
    <AlarmSettingPageWrapper>
      {currentTab === "school" ? (
        <MobileSchoolAlarmSetting location="Notice Alarm Page" />
      ) : (
        <MobileDeptAlarmSetting location="Notice Alarm Page" />
      )}
    </AlarmSettingPageWrapper>
  );
}

/**
 * 학교 공지 알리미 설정 컴포넌트
 */
export function MobileSchoolAlarmSetting({
  location = "Notice Alarm Page",
}: {
  location?: string;
}) {
  const [categories, setCategories] = useState<string[]>([]);
  const [subscribedCategories, setSubscribedCategories] = useState<string[]>(
    [],
  );
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [newKeyword, setNewKeyword] = useState("");
  const [isExcluded, setIsExcluded] = useState(false);
  const [selectedCategoryForKeyword, setSelectedCategoryForKeyword] =
    useState("전체");
  const [isLoading, setIsLoading] = useState(true);

  const fetchSchoolData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [catRes, subRes, keyRes] = await Promise.all([
        getSchoolNoticeCategories(),
        getKeywordsNotice(),
        getKeywords(),
      ]);
      setCategories(catRes.data);
      setSubscribedCategories(subRes.data.map((k) => k.category || ""));
      setKeywords(
        keyRes.data.filter(
          (k) => k.type === "SCHOOL_NOTICE" && k.keyword !== null,
        ),
      );
    } catch (error) {
      console.error("학교 공지 알리미 데이터 로드 실패:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchoolData();
  }, [fetchSchoolData]);

  const handleToggleCategory = async (category: string) => {
    const isSubscribed = subscribedCategories.includes(category);

    const nextCategories = isSubscribed
      ? subscribedCategories.filter((c) => c !== category)
      : [...subscribedCategories, category];

    try {
      await subscribeKeywordsNotice(nextCategories);
      setSubscribedCategories(nextCategories);
      mixpanelTrack.noticeCategoryToggled(category, !isSubscribed, location);
    } catch (error) {
      console.error("학교 공지 카테고리 구독 실패:", error);
    }
  };

  const handleAddKeyword = async () => {
    if (!newKeyword.trim()) return;
    try {
      const categoryParam =
        selectedCategoryForKeyword === "전체"
          ? undefined
          : selectedCategoryForKeyword;
      await createKeyword(newKeyword, undefined, categoryParam, isExcluded);
      mixpanelTrack.noticeKeywordAdded(
        "School",
        newKeyword,
        selectedCategoryForKeyword,
        location,
        isExcluded,
      );
      setNewKeyword("");
      setIsExcluded(false);
      const keyRes = await getKeywords();
      setKeywords(
        keyRes.data.filter(
          (k) => k.type === "SCHOOL_NOTICE" && k.keyword !== null,
        ),
      );
    } catch (error) {
      console.error("학교 공지 키워드 등록 실패:", error);
    }
  };

  // 엔터 키 핸들러
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      handleAddKeyword();
    }
  };

  const handleDeleteKeyword = async (keywordId: number) => {
    const targetKeyword = keywords.find((k) => k.keywordId === keywordId);
    const confirmed = await showConfirm("키워드를 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteKeyword(keywordId);
      if (targetKeyword) {
        mixpanelTrack.noticeKeywordDeleted(
          "School",
          targetKeyword.keyword || "",
          targetKeyword.category || "전체",
          location,
          Boolean(targetKeyword.isExcluded),
        );
      }
      setKeywords((prev) => prev.filter((k) => k.keywordId !== keywordId));
    } catch (error) {
      console.error("학교 공지 키워드 삭제 실패:", error);
    }
  };

  return (
    <>
      <KeyWordSettingWrapper>
        <TitleContentArea
          description={
            <>
              학교 공지 알리미를 설정해보세요.
              <br />새 글이 올라오면 푸시알림으로 알려드려요.
            </>
          }
        />

        <TitleContentArea
          title={"학교 공지 모두 알림 받기"}
          description={
            subscribedCategories.length > 0
              ? `${subscribedCategories.length}개 카테고리에서 전체 새 글 알림을 받고 있어요.`
              : "원하는 카테고리의 모든 새 글 알림을 설정해보세요."
          }
        >
          <Box style={{ padding: "16px 20px" }}>
            <ChipContainer>
              {isLoading
                ? Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton
                    key={`cat-skeleton-${i}`}
                    variant="tag"
                    width={60}
                    height={32}
                    style={{ borderRadius: "100px" }}
                  />
                ))
                : categories.map((cat) => (
                  <SelectableChip
                    key={cat}
                    $selected={subscribedCategories.includes(cat)}
                    onClick={() => handleToggleCategory(cat)}
                  >
                    {cat}
                  </SelectableChip>
                ))}
            </ChipContainer>
          </Box>
        </TitleContentArea>

        <TitleContentArea
          title={"키워드로 알림 받기"}
          description={"원하는 카테고리에 키워드 알림을 설정해보세요."}
        >
          <Box style={{ padding: "16px 20px" }}>
            <Wrapper>
              <HorizontalScrollWrapper>
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <Skeleton
                      key={`select-skeleton-${i}`}
                      variant="tag"
                      width={60}
                      height={32}
                      style={{ borderRadius: "100px" }}
                    />
                  ))
                ) : (
                  <>
                    <SelectableChip
                      $selected={selectedCategoryForKeyword === "전체"}
                      onClick={() => setSelectedCategoryForKeyword("전체")}
                    >
                      전체
                    </SelectableChip>
                    {categories.map((cat) => (
                      <SelectableChip
                        key={`select-${cat}`}
                        $selected={selectedCategoryForKeyword === cat}
                        onClick={() => setSelectedCategoryForKeyword(cat)}
                      >
                        {cat}
                      </SelectableChip>
                    ))}
                  </>
                )}
              </HorizontalScrollWrapper>
              <InputWrapper>
                <StyledInput
                  placeholder={
                    isExcluded
                      ? "제외할 키워드를 입력해주세요."
                      : "알림 받을 키워드를 입력해주세요."
                  }
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={handleKeyDown} // 엔터 감지
                />
                <TextButton
                  disabled={!newKeyword.trim()}
                  onClick={handleAddKeyword}
                >
                  등록
                </TextButton>
              </InputWrapper>

              <ExcludeToggleRow onClick={() => setIsExcluded(!isExcluded)}>
                <ExcludeCheckCircle $checked={isExcluded}>
                  {isExcluded && <Check size={12} color="var(--text-inverse)" strokeWidth={3} />}
                </ExcludeCheckCircle>
                <ExcludeLabel>이 키워드가 포함된 공지는 알림에서 제외하기</ExcludeLabel>
              </ExcludeToggleRow>
            </Wrapper>
          </Box>
        </TitleContentArea>

        {(isLoading || keywords.length > 0) && (
          <TitleContentArea
            description={
              keywords.some((k) => k.isExcluded)
                ? `알림 키워드 ${keywords.filter((k) => !k.isExcluded).length}개 · 제외 키워드 ${keywords.filter((k) => k.isExcluded).length}개`
                : `${keywords.length}개 키워드로 알림을 받고 있어요.`
            }
          >
            <Box style={{ padding: "16px 20px" }}>
              <ListWrapper>
                {isLoading
                  ? Array.from({ length: 3 }).map((_, i) => (
                    <React.Fragment key={`key-skeleton-${i}`}>
                      <Skeleton
                        variant="text"
                        width="100%"
                        height={20}
                        style={{ margin: "4px 0" }}
                      />
                      {i < 2 && <Divider margin={"16px 0"} />}
                    </React.Fragment>
                  ))
                  : keywords.map((item, index) => (
                    <React.Fragment key={item.keywordId}>
                      <RegisteredKeywordItem
                        keyword={`${item.keyword}${item.category ? ` (${item.category})` : " (전체)"}`}
                        isExcluded={Boolean(item.isExcluded)}
                        onDelete={() => handleDeleteKeyword(item.keywordId)}
                      />
                      {index < keywords.length - 1 && (
                        <Divider margin={"16px 0"} />
                      )}
                    </React.Fragment>
                  ))}
              </ListWrapper>
            </Box>
          </TitleContentArea>
        )}
      </KeyWordSettingWrapper>
    </>
  );
}

/**
 * 학과 공지 알리미 설정 컴포넌트 (기존 로직 보정)
 */
function MobileDeptAlarmSetting({
  location = "Notice Alarm Page",
}: {
  location?: string;
}) {
  const { userInfo } = useUserStore();
  const locationPath = useLocation();

  const [keyword, setKeyword] = useState("");
  const [isExcluded, setIsExcluded] = useState(false);
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [allAlarm, setAllAlarm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const newParams = new URLSearchParams(locationPath.search);
    setKeyword(newParams.get("category") || "");
  }, [locationPath.search]);

  useEffect(() => {
    fetchKeywords();
  }, []);

  useEffect(() => {
    // 학과 전체 알림은 keyword가 null이고 type이 DEPARTMENT인 경우
    setAllAlarm(
      keywords.some((k) => k.type === "DEPARTMENT" && k.keyword === null),
    );
  }, [keywords]);

  const registeredKeywords = useMemo(
    () =>
      keywords.filter(
        (item): item is Keyword & { keyword: string } =>
          item.type === "DEPARTMENT" && item.keyword !== null,
      ),
    [keywords],
  );

  const fetchKeywords = async () => {
    setIsLoading(true);
    try {
      const res = await getKeywords();
      console.log(res);
      setKeywords(res.data);
    } catch (error) {
      console.error("키워드 목록 불러오기 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddKeyword = async () => {
    if (!keyword) return;

    try {
      await createKeyword(keyword, userInfo.departmentCode, undefined, isExcluded);
      mixpanelTrack.noticeKeywordAdded(
        "Department",
        keyword,
        userInfo.department,
        location,
        isExcluded,
      );
      setKeyword("");
      setIsExcluded(false);
      fetchKeywords();
    } catch (error) {
      console.error("키워드 등록 실패:", error);
    }
  };

  // 엔터 키 핸들러
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      handleAddKeyword();
    }
  };

  const handleDeleteKeyword = async (keywordId: number) => {
    const targetKeyword = keywords.find((k) => k.keywordId === keywordId);
    const confirmed = await showConfirm("키워드를 삭제할까요?", {
      confirmText: "삭제",
      confirmVariant: "danger",
    });
    if (!confirmed) {
      return;
    }

    try {
      await deleteKeyword(keywordId);
      if (targetKeyword) {
        mixpanelTrack.noticeKeywordDeleted(
          "Department",
          targetKeyword.keyword || "",
          userInfo.department,
          location,
          Boolean(targetKeyword.isExcluded),
        );
      }
      fetchKeywords();
    } catch (error) {
      console.error("키워드 삭제 실패:", error);
    }
  };

  const handleToggleAllAlarm = async (checked: boolean) => {
    try {
      if (checked) {
        // 학과 전체 알림 구독
        await subscribeSchoolDepartment([userInfo.departmentCode]);
        fetchKeywords();
      } else {
        // 빈 배열 전달로 전체 알림 해제
        await subscribeSchoolDepartment([]);
      }

      setAllAlarm(checked);
      mixpanelTrack.noticeAllToggled(userInfo.department, checked, location);
    } catch (error) {
      console.error("전체 공지 알림 설정 실패:", error);
    }
  };

  return (
    <>
      <KeyWordSettingWrapper>
        <TitleContentArea
          description={
            <>
              학과 공지 알리미를 설정해보세요.
              <br />새 글이 올라오면 푸시알림으로 알려드려요.
              <br />
              학과 정보를 변경한 경우 모든 알림을 해제 후 다시 설정해주세요.
            </>
          }
        />
      </KeyWordSettingWrapper>
      <Box
        style={{
          // 토글 상태에 따른 스타일 분기
          background: allAlarm
            ? "linear-gradient(135deg, rgb(224, 234, 255) 0%, rgb(240, 244, 255) 100%)"
            : "var(--bg-muted)",
          margin: "0 var(--page-inline)",
          boxShadow: allAlarm
            ? "0 8px 24px rgba(59, 130, 246, 0.15)"
            : "0 8px 24px rgba(0, 0, 0, 0.05)",
          border: allAlarm
            ? "1px solid rgba(255, 255, 255, 0.5)"
            : "1px solid var(--border-default)",
          padding: "16px 20px",
        }}
      >
        <AllAlarmCheckBoxWrapper
          onClick={() => handleToggleAllAlarm(!allAlarm)}
        >
          <div>
            <div className="first-line">학과 공지 모두 알림 받기</div>
            <div className="second-line">
              {isLoading ? (
                <Skeleton width={200} height={14} />
              ) : allAlarm ? (
                <>
                  {
                    keywords.find(
                      (k) => k.type === "DEPARTMENT" && k.keyword === null,
                    )?.department
                  }
                  의 모든 공지사항 푸시알림을 받고 있어요.
                </>
              ) : (
                <>키워드에 상관 없이 모든 새 글 알림을 받아보세요.</>
              )}
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <Switch checked={allAlarm} onCheckedChange={handleToggleAllAlarm} />
          </div>
        </AllAlarmCheckBoxWrapper>
      </Box>

      <KeyWordSettingWrapper>
        <TitleContentArea title={"키워드로 알림 받기"}>
          <Box style={{ padding: "16px 20px" }}>
            <Wrapper>
              <InputWrapper>
                <StyledInput
                  placeholder={
                    isExcluded
                      ? "제외할 키워드를 입력해주세요."
                      : "알림 받을 키워드를 입력해주세요."
                  }
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  onKeyDown={handleKeyDown} // 엔터 감지
                />
                <TextButton disabled={!keyword} onClick={handleAddKeyword}>
                  등록
                </TextButton>
              </InputWrapper>

              <ExcludeToggleRow onClick={() => setIsExcluded(!isExcluded)}>
                <ExcludeCheckCircle $checked={isExcluded}>
                  {isExcluded && <Check size={12} color="var(--text-inverse)" strokeWidth={3} />}
                </ExcludeCheckCircle>
                <ExcludeLabel>이 키워드가 포함된 공지는 알림에서 제외하기</ExcludeLabel>
              </ExcludeToggleRow>

              <CategorySelectorNew categories={NoticeRecommendKeywords} />
            </Wrapper>
          </Box>
        </TitleContentArea>

        {(isLoading || registeredKeywords.length > 0) && (
          <TitleContentArea
            description={
              registeredKeywords.some((k) => k.isExcluded)
                ? `알림 키워드 ${registeredKeywords.filter((k) => !k.isExcluded).length}개 · 제외 키워드 ${registeredKeywords.filter((k) => k.isExcluded).length}개`
                : `${registeredKeywords.length}개 키워드로 알림을 받고 있어요.`
            }
          >
            <Box style={{ padding: "16px 20px" }}>
              <ListWrapper>
                {isLoading
                  ? Array.from({ length: 2 }).map((_, i) => (
                    <React.Fragment key={`key-skeleton-${i}`}>
                      <Skeleton
                        variant="text"
                        width="100%"
                        height={20}
                        style={{ margin: "4px 0" }}
                      />
                      {i < 1 && <Divider margin={"16px 0"} />}
                    </React.Fragment>
                  ))
                  : registeredKeywords.map((item, index) => (
                    <React.Fragment key={item.keywordId}>
                      <RegisteredKeywordItem
                        keyword={item.keyword}
                        isExcluded={Boolean(item.isExcluded)}
                        onDelete={() => handleDeleteKeyword(item.keywordId)}
                      />
                      {index < registeredKeywords.length - 1 && (
                        <Divider margin={"16px 0"} />
                      )}
                    </React.Fragment>
                  ))}
              </ListWrapper>
            </Box>
          </TitleContentArea>
        )}
      </KeyWordSettingWrapper>
    </>
  );
}

const AlarmSettingPageWrapper = styled.div`
  --page-inline: ${MOBILE_PAGE_GUTTER};
  display: flex;
  flex-direction: column;
  gap: 24px;
  flex: 1;
  width: 100%;
  box-sizing: border-box;
  padding: 16px 0;
  //min-height: 100svh;

  @media ${DESKTOP_MEDIA} {
    --page-inline: 0px;
  }
`;

const AllAlarmCheckBoxWrapper = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  width: 100%;

  gap: 16px;
  word-break: keep-all;

  .first-line {
    color: var(--text-primary);
    font-size: 18px;
    font-weight: 700;
    margin-bottom: 4px;
  }

  .second-line {
    color: var(--gray-600);
    font-size: 13px;
    font-weight: 500;
    line-height: 1.4;
  }
`;

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
`;

const KeyWordSettingWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 0 var(--page-inline);
`;

const ListWrapper = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const InputWrapper = styled.div`
  position: relative;
  width: 100%;
`;

const StyledInput = styled.input`
  width: 100%;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  padding: 14px 16px;
  padding-right: 60px;
  box-sizing: border-box;
  background-color: var(--bg-subtle);

  color: var(--text-secondary);
  font-size: 15px;
  font-weight: 600;
  transition: all 0.2s ease;

  &:focus {
    outline: none;
    border-color: var(--interactive-primary);
    background-color: var(--bg-base);
    box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
  }

  &::placeholder {
    color: var(--text-disabled);
    font-weight: 500;
  }

  &:disabled {
    background-color: var(--bg-muted);
    color: var(--text-disabled);
    cursor: not-allowed;
    border-color: var(--border-default);
    box-shadow: none;
  }
`;

const TextButton = styled.button<{ disabled?: boolean }>`
  position: absolute;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);

  border: none;
  background: none;
  cursor: pointer;

  font-size: 15px;
  font-weight: 700;
  color: ${(props) => (props.disabled ? "var(--text-disabled)" : "var(--interactive-primary)")};
  transition: color 0.2s ease;

  &:disabled {
    cursor: not-allowed;
  }
`;

const ChipContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
`;

const SelectableChip = styled.div<{ $selected: boolean }>`
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  height: fit-content;
  border-radius: 100px;
  padding: 8px 14px;
  box-sizing: border-box;
  font-size: 14px;
  font-weight: 500;
  background: ${({ $selected }) => ($selected ? "var(--interactive-primary)" : "var(--bg-base)")};
  color: ${({ $selected }) => ($selected ? "var(--text-on-brand)" : "var(--gray-600)")};
  box-shadow: ${SOFT_CHIP_SHADOW};
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
`;

const HorizontalScrollWrapper = styled.div`
  display: flex;
  flex-direction: row;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 4px;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const ExcludeToggleRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
  padding: 4px 2px;
`;

const ExcludeCheckCircle = styled.div<{ $checked: boolean }>`
  width: 18px;
  height: 18px;
  border-radius: 5px;
  border: 1.5px solid ${({ $checked }) => ($checked ? "var(--border-error)" : "var(--border-strong)")};
  background-color: ${({ $checked }) => ($checked ? "var(--red-500)" : "var(--bg-base)")};
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
  flex-shrink: 0;
`;

const ExcludeLabel = styled.span`
  font-size: 13px;
  font-weight: 500;
  color: var(--gray-700);
`;

