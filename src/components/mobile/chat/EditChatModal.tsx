import * as Dialog from "@radix-ui/react-dialog";
import { showAlert } from "@/stores/useDialogStore";
import styled, { keyframes } from "styled-components";
import BottomButtonGroup from "@/components/common/BottomButtonGroup";
import { useState, useEffect } from "react";
import { updateChatRoomInfo } from "@/apis/chat";
import { useQueryClient } from "@tanstack/react-query";
import Icon from "@/components/common/Icon";
import Switch from "@/components/common/Switch";
import { ChatRoom } from "@/types/chat";
import { sanitizeErrorMessage, trackEvent } from "@/utils/mixpanel";

function resolveThumbnailPreviewUrl(url?: string | null): string | null {
  if (!url || !url.trim()) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const baseUrl = import.meta.env.VITE_API_BASE_URL || "";
  return `${baseUrl}${trimmed}`.replace(/(?<!:)\/\/+/g, "/");
}

const contentShow = keyframes`
  from { opacity: 0; transform: translate(-50%, -48%) scale(0.96); }
  to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
`;

const fadeIn = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

interface EditChatModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  roomId: number | string;
  initialData?: ChatRoom | null;
  onUpdated?: () => void;
}

export default function EditChatModal({
  isOpen,
  onOpenChange,
  roomId,
  initialData,
  onUpdated,
}: EditChatModalProps) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initialData?.title || "");
  const [description, setDescription] = useState(
    initialData?.description || "",
  );
  const [joinClosed, setJoinClosed] = useState(
    Boolean(initialData?.joinClosed),
  );
  const [thumbnail, setThumbnail] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    resolveThumbnailPreviewUrl(initialData?.thumbnailUrl),
  );
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen && initialData) {
      setTitle(initialData.title);
      setDescription(initialData.description || "");
      setJoinClosed(Boolean(initialData.joinClosed));
      setThumbnail(null);
      setPreviewUrl(resolveThumbnailPreviewUrl(initialData.thumbnailUrl));
    }
  }, [isOpen, initialData]);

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

  const handleUpdate = async () => {
    if (!title.trim()) {
      void showAlert("방 제목을 입력해 주세요.");
      return;
    }

    setIsLoading(true);
    try {
      await updateChatRoomInfo(
        roomId,
        {
          title: title.trim(),
          description: description.trim(),
          maxCapacity: initialData?.maxCapacity || 500,
          joinClosed,
        },
        thumbnail || undefined,
      );
      trackEvent("[채팅] 채팅방 정보 수정 완료", {
        채팅방_id: roomId,
        참여_마감_여부: joinClosed,
        썸네일_변경_여부: Boolean(thumbnail),
      });
      void showAlert("채팅방 정보가 수정되었어요.");
      queryClient.invalidateQueries({ queryKey: ["chatMessages", roomId] });
      queryClient.invalidateQueries({ queryKey: ["myChatRooms"] });
      queryClient.invalidateQueries({ queryKey: ["openChatRoomsDiscovery"] });
      onUpdated?.();
      onOpenChange(false);
    } catch (error) {
      trackEvent("[채팅] 채팅방 정보 수정 실패", {
        채팅방_id: roomId,
        오류_메시지: sanitizeErrorMessage(error),
      });
      console.error("채팅방 수정 실패:", error);
      void showAlert("채팅방 수정에 실패했어요.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <StyledOverlay />
        <StyledContent>
          <Header>
            <Title>채팅방 정보 수정</Title>
          </Header>

          <FormArea>
            <ThumbnailGroup>
              <Label>방 썸네일</Label>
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
              <ToggleRow
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  setJoinClosed((prev) => !prev);
                }}
              >
                <Label style={{ margin: 0 }}>신규 참여 받기</Label>
                <Switch
                  checked={!joinClosed}
                  onCheckedChange={(checked) => setJoinClosed(!checked)}
                />
              </ToggleRow>
              <HelperText>
                마감하면 둘러보기에서 숨겨지고 새 참여가 막혀요. 기존 참여자는
                계속 대화할 수 있어요.
              </HelperText>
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
              label: isLoading ? "수정 중..." : "수정하기",
              onClick: handleUpdate,
              backgroundColor: "var(--interactive-primary)",
              textColor: "var(--text-on-brand)",
              disabled: isLoading,
            }}
            padding="16px 24px 24px"
            height="88px"
            position="static"
          />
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
  z-index: 2001;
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

const ToggleRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0;
  cursor: pointer;
`;

const HelperText = styled.p`
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-tertiary);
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

const Label = styled.label`
  font-size: 14px;
  font-weight: 600;
  color: var(--gray-600);
  align-self: flex-start;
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
