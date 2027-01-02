import * as Dialog from "@radix-ui/react-dialog";
import { showAlert } from "@/stores/useDialogStore";
import { getApiErrorMessage } from "@/utils/apiError";
import styled, { keyframes } from "styled-components";
import Icon from "@/components/common/Icon";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { requestFriend, searchFriend } from "@/apis/friends";
import FloatingSearchBar from "@/components/mobile/common/FloatingSearchBar";
import SocialUserCard from "@/components/mobile/social/SocialUserCard";
import { FriendResponseDto } from "@/types/friends";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import { mixpanelTrack } from "@/utils/mixpanel";

const contentShow = keyframes`
  from { opacity: 0; transform: translate(-50%, -48%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

interface AddFriendModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function AddFriendModal({
  isOpen,
  onOpenChange,
}: AddFriendModalProps) {
  useSheetBackHandler(isOpen, () => onOpenChange(false));
  const queryClient = useQueryClient();
  const [nicknameInput, setNicknameInput] = useState("");
  const [searchResult, setSearchResult] = useState<FriendResponseDto | null>(
    null,
  );
  const [isSearching, setIsSearching] = useState(false);

  const searchMutation = useMutation({
    mutationFn: searchFriend,
    onMutate: () => {
      setIsSearching(true);
      setSearchResult(null);
    },
    onSuccess: (res) => {
      setSearchResult(res.data);
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "유저를 찾을 수 없어요."));
    },
    onSettled: () => {
      setIsSearching(false);
    },
  });

  const requestMutation = useMutation({
    mutationFn: (nickname: string) => requestFriend(nickname),
    onSuccess: () => {
      mixpanelTrack.friendActionClicked("친구 요청 전송");
      void showAlert("친구 요청을 보냈어요.");
      setNicknameInput("");
      setSearchResult(null);
      queryClient.invalidateQueries({ queryKey: ["sentPendingFriends"] });
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      void showAlert(getApiErrorMessage(error, "친구 요청에 실패했어요."));
    },
  });

  const handleSearch = () => {
    if (!nicknameInput.trim()) return;
    searchMutation.mutate(nicknameInput.trim());
  };

  const handleRequest = () => {
    if (!searchResult) return;
    requestMutation.mutate(searchResult.nickname);
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <StyledOverlay />
        <StyledContent>
          <Header>
            <Title>친구 추가</Title>
            <CloseButton onClick={() => onOpenChange(false)}>
              <Icon name="close-md" size={24} color="var(--text-primary)" />
            </CloseButton>
          </Header>

          <Content>
            <Description>
              정확한 닉네임으로만 찾을 수 있어요.
              <br />
              수락 전에는 상대방의 실명이 보이지 않아요.
            </Description>

            <ResultArea>
              {isSearching ? (
                <EmptyResult>검색 중...</EmptyResult>
              ) : searchResult ? (
                <div>
                  <SocialUserCard
                    name={searchResult.nickname}
                    subtitle={searchResult.studentId || ""}
                    fireId={searchResult.fireId}
                  />
                  <SubmitButton
                    disabled={requestMutation.isPending}
                    onClick={handleRequest}
                  >
                    <Icon name="user-add" size={18} />
                    {requestMutation.isPending
                      ? "요청 중..."
                      : "친구 요청 보내기"}
                  </SubmitButton>
                </div>
              ) : (
                nicknameInput.trim() &&
                !isSearching && (
                  <EmptyResult>
                    닉네임을 입력하고 돋보기를 눌러주세요.
                  </EmptyResult>
                )
              )}
            </ResultArea>

            <SearchBarContainer>
              <FloatingSearchBar
                value={nicknameInput}
                onChange={(val) => {
                  setNicknameInput(val);
                  if (searchResult) setSearchResult(null);
                }}
                onSubmit={handleSearch}
                onSearch={handleSearch}
                placeholder="닉네임을 입력하세요."
                isActive={true}
                disableCollapse={true}
                disableHistory={true}
              />
            </SearchBarContainer>
          </Content>
        </StyledContent>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const StyledOverlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 2000;
  background-color: rgba(0, 0, 0, 0.4);
  animation: ${fadeIn} 200ms ease-out;
  backdrop-filter: blur(4px);
`;

const StyledContent = styled(Dialog.Content)`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 90vw;
  max-width: 400px;
  background-color: var(--bg-base);
  border-radius: 24px;
  z-index: 2001;
  display: flex;
  flex-direction: column;
  outline: none;
  animation: ${contentShow} 250ms cubic-bezier(0.16, 1, 0.3, 1);
  overflow: hidden;
  max-height: 85vh;
`;

const Header = styled.div`
  padding: 20px;
  padding-bottom: 0;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
`;

const Title = styled(Dialog.Title)`
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
`;

const CloseButton = styled.button`
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px;
`;

const Content = styled.div`
  padding: 0 20px 20px 20px;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  flex: 1;

  &::-webkit-scrollbar {
    width: 0;
    display: none;
  }
`;

const Description = styled.p`
  font-size: 14px;
  color: var(--text-tertiary);
  margin: 0;
  line-height: 1.5;
`;

const ResultArea = styled.div`
  min-height: 100px;
  display: flex;
  flex-direction: column;
  justify-content: center;
`;

const EmptyResult = styled.div`
  text-align: center;
  color: var(--text-disabled);
  font-size: 14px;
  padding: 20px 0;
`;

const SubmitButton = styled.button`
  margin-top: 12px;
  width: 100%;
  padding: 14px;
  background-color: var(--interactive-primary);
  color: var(--text-on-brand);
  border: none;
  border-radius: 12px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  transition: all 0.2s;

  &:disabled {
    background-color: var(--bg-disabled);
    color: var(--text-tertiary);
    cursor: not-allowed;
  }

  &:active:not(:disabled) {
    transform: scale(0.98);
    opacity: 0.9;
  }
`;

const SearchBarContainer = styled.div`
  width: 100%;
  flex-shrink: 0;
  margin-top: 12px;
`;

