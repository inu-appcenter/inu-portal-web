import * as Dialog from "@radix-ui/react-dialog";
import styled, { keyframes } from "styled-components";
import Box from "@/components/common/Box";
import BottomButtonGroup from "@/components/common/BottomButtonGroup";
import { useState } from "react";
import { createChatRoom } from "@/apis/chat";
import { ChatIdentityMode } from "@/types/chat";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import Icon from "@/components/common/Icon";
import { useSheetBackHandler } from "@/hooks/useSheetBackHandler";
import { mixpanelTrack } from "@/utils/mixpanel";

const IDENTITY_MODE_OPTIONS: {
  value: ChatIdentityMode;
  label: string;
  description: string;
}[] = [
  {
    value: "ANONYMOUS",
    label: "익명",
    description: "방마다 랜덤 익명 번호로 대화해요.",
  },
  {
    value: "NICKNAME",
    label: "닉네임",
    description: "설정한 닉네임으로 대화해요.",
  },
  {
    value: "REAL_NAME",
    label: "실명",
    description: "포털 실명으로 대화해요.",
  },
];

const contentShow = keyframes`
  from { opacity: 0; transform: translate(-50%, -48%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

interface CreateChatModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function CreateChatModal({
  isOpen,
  onOpenChange,
}: CreateChatModalProps) {
  useSheetBackHandler(isOpen, () => onOpenChange(false));
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [maxCapacity, setMaxCapacity] = useState(10);
  const [identityMode, setIdentityMode] =
    useState<ChatIdentityMode>("ANONYMOUS");
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setThumbnail(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      alert("방 제목을 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      const isAnonymous = identityMode === "ANONYMOUS";
      const response: any = await createChatRoom(
        title.trim(),
        maxCapacity,
        isAnonymous,
        "OPEN", // 오픈 채팅 고정
        description.trim(),
        thumbnail || undefined,
        identityMode,
      );
      const roomId = response.data?.id || response.id;
      mixpanelTrack.contentCreated("chat", "open_chat_room", {
        max_capacity: maxCapacity,
        is_anonymous: isAnonymous,
        identity_mode: identityMode,
        has_thumbnail: !!thumbnail,
      });
      onOpenChange(false);
      navigate(`${ROUTES.CHAT.ROOT}/${roomId}`);
    } catch (error) {
      console.error("채팅방 생성 실패:", error);
      alert("채팅방 생성에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <StyledOverlay />
        <StyledContent>
          <Box
            style={{
              width: "100%",
              padding: "0",
              display: "flex",
              flexDirection: "column",
              gap: "0",
              alignItems: "stretch",
              overflow: "hidden",
            }}
          >
            <Header>
              <Title>오픈채팅방 만들기</Title>
            </Header>

            <FormArea>
              <ThumbnailGroup>
                <Label style={{ alignSelf: "center" }}>방 썸네일</Label>
                <ThumbnailInputWrapper>
                  <ThumbnailPreview src={previewUrl || ""}>
                    {!previewUrl && <Icon name="camera" size={24} color="var(--gray-300)" />}
                  </ThumbnailPreview>
                  <FileInput
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                  />
                  <EditBadge>
                    <Icon name="camera" size={14} color="white" />
                  </EditBadge>
                </ThumbnailInputWrapper>
              </ThumbnailGroup>

              <FormGroup>
                <Label>방 제목</Label>
                <Input
                  placeholder="오픈채팅방 주제를 입력하세요"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </FormGroup>

              <FormGroup>
                <Label>방 소개 (선택)</Label>
                <TextArea
                  placeholder="채팅방에 대해 짧게 소개해주세요"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </FormGroup>

              <FormGroup>
                <Label>최대 인원 (2~500명)</Label>
                <Input
                  type="number"
                  min={2}
                  max={500}
                  value={maxCapacity}
                  onChange={(e) =>
                    setMaxCapacity(
                      Math.min(500, Math.max(2, parseInt(e.target.value) || 2)),
                    )
                  }
                />
              </FormGroup>

              <FormGroup>
                <Label>대화 이름 방식</Label>
                <SegmentGroup role="radiogroup" aria-label="대화 이름 방식">
                  {IDENTITY_MODE_OPTIONS.map((option) => (
                    <SegmentButton
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={identityMode === option.value}
                      $active={identityMode === option.value}
                      onClick={() => setIdentityMode(option.value)}
                    >
                      {option.label}
                    </SegmentButton>
                  ))}
                </SegmentGroup>
                <ModeHint>
                  {
                    IDENTITY_MODE_OPTIONS.find((o) => o.value === identityMode)
                      ?.description
                  }
                </ModeHint>
              </FormGroup>
            </FormArea>

            <BottomButtonGroup
              leftButton={{
                label: "취소",
                onClick: () => onOpenChange(false),
                backgroundColor: "var(--bg-muted)",
                textColor: "var(--text-primary)",
              }}
              rightButton={{
                label: isLoading ? "생성 중..." : "방 만들기",
                onClick: handleCreate,
                backgroundColor: "var(--interactive-primary)",
                textColor: "var(--text-on-brand)",
                disabled: isLoading,
              }}
              padding="16px 24px 24px"
              height="88px"
              position="static"
            />
          </Box>
        </StyledContent>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const StyledOverlay = styled(Dialog.Overlay)`
  position: fixed;
  inset: 0;
  z-index: 1000;
  background-color: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  animation: ${fadeIn} 200ms ease-out;
`;

const StyledContent = styled(Dialog.Content)`
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 90vw;
  max-width: 400px;
  z-index: 1001;
  display: flex;
  flex-direction: column;
  outline: none;
  animation: ${contentShow} 200ms cubic-bezier(0.16, 1, 0.3, 1);
  background-color: var(--bg-base);
  border-radius: 24px;
  max-height: 85vh;
  overflow: hidden;
`;

const Header = styled.div`
  padding: 24px 24px 16px;
  flex-shrink: 0;
`;

const Title = styled(Dialog.Title)`
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  margin: 0;
`;

const FormArea = styled.div`
  padding: 0 24px 16px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow-y: auto;
  flex: 1;

  &::-webkit-scrollbar {
    width: 0;
    display: none;
  }
`;

const FormGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Label = styled.label`
  font-size: 14px;
  font-weight: 600;
  color: var(--gray-600);
`;

const ThumbnailGroup = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
`;

const ThumbnailInputWrapper = styled.label`
  position: relative;
  cursor: pointer;
`;

const ThumbnailPreview = styled.div<{ src: string }>`
  width: 100px;
  height: 100px;
  border-radius: 20px;
  background-color: var(--bg-muted);
  background-image: ${({ src }) => (src ? `url(${src})` : "none")};
  background-size: cover;
  background-position: center;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--border-default);
`;

const FileInput = styled.input`
  display: none;
`;

const EditBadge = styled.div`
  position: absolute;
  right: -4px;
  bottom: -4px;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background-color: var(--interactive-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid var(--bg-base);
`;

const Input = styled.input`
  width: 100%;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  font-size: 16px;
  box-sizing: border-box;
  outline: none;

  &:focus {
    border-color: var(--interactive-primary);
  }
`;

const TextArea = styled.textarea`
  width: 100%;
  padding: 12px 16px;
  border-radius: 12px;
  border: 1px solid var(--border-default);
  font-size: 16px;
  box-sizing: border-box;
  outline: none;
  resize: none;
  font-family: inherit;

  &:focus {
    border-color: var(--interactive-primary);
  }
`;

const SegmentGroup = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background-color: var(--bg-muted);
`;

const SegmentButton = styled.button<{ $active: boolean }>`
  padding: 10px 8px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  background-color: ${({ $active }) =>
    $active ? "var(--bg-base)" : "transparent"};
  color: ${({ $active }) =>
    $active ? "var(--text-primary)" : "var(--text-tertiary)"};
  box-shadow: ${({ $active }) =>
    $active ? "0 1px 3px rgba(0, 0, 0, 0.08)" : "none"};
  transition: background-color 150ms ease, color 150ms ease;

  &:active {
    transform: scale(0.98);
  }
`;

const ModeHint = styled.p`
  margin: 0;
  font-size: 13px;
  color: var(--text-tertiary);
`;
