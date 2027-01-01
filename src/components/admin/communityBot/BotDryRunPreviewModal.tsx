import styled from "styled-components";
import AdminModal from "@/components/admin/AdminModal";
import { BotTriggerResult } from "@/types/admin";
import { formatSeedTypeLabel, formatTriggerStatus } from "./botLabels";

interface BotDryRunPreviewModalProps {
  isOpen: boolean;
  label: string;
  result: BotTriggerResult | null;
  onClose: () => void;
}

const BotDryRunPreviewModal = ({
  isOpen,
  label,
  result,
  onClose,
}: BotDryRunPreviewModalProps) => {
  const isSuccess = result?.status === "ok";

  return (
    <AdminModal isOpen={isOpen} onClose={onClose} title={`${label} 미리보기`}>
      <Body>
        {!result ? (
          <Muted>표시할 결과가 없습니다.</Muted>
        ) : isSuccess ? (
          <>
            <MetaRow>
              {result.category && <Badge>{result.category}</Badge>}
              {result.decision && (
                <Badge>{formatSeedTypeLabel(result.decision)}</Badge>
              )}
              {typeof result.score === "number" && (
                <Badge>{result.score}점</Badge>
              )}
              {result.theme && <Badge>{result.theme}</Badge>}
              {result.persona_code && <Muted>{result.persona_code}</Muted>}
            </MetaRow>

            <Notice>미리보기 결과라서 실제 게시판에는 올라가지 않았어요.</Notice>

            {result.title && <PreviewTitle>{result.title}</PreviewTitle>}
            {result.content && <PreviewContent>{result.content}</PreviewContent>}
            {result.reply && <PreviewContent>{result.reply}</PreviewContent>}
            {result.reason && <ReasonBox>판단 근거: {result.reason}</ReasonBox>}
          </>
        ) : (
          <>
            <StatusLine>
              {formatTriggerStatus(result.status)}
            </StatusLine>
            {result.evaluated && result.evaluated.length > 0 && (
              <EvalList>
                {result.evaluated.map((item, idx) => (
                  <EvalRow key={`${item.seed_key || idx}`}>
                    <EvalHeader>
                      <span>{formatSeedTypeLabel(item.decision)}</span>
                      <span>{item.score ?? 0}점</span>
                    </EvalHeader>
                    <Muted>{item.reason || item.seed_key}</Muted>
                  </EvalRow>
                ))}
              </EvalList>
            )}
          </>
        )}

        <Footer>
          <CloseButton type="button" onClick={onClose}>
            닫기
          </CloseButton>
        </Footer>
      </Body>
    </AdminModal>
  );
};

export default BotDryRunPreviewModal;

const Body = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const MetaRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
`;

const Badge = styled.span`
  padding: 4px 8px;
  border-radius: 6px;
  background: #f2f4f6;
  color: #191f28;
  font-size: 12px;
  font-weight: 500;
`;

const Notice = styled.p`
  margin: 0;
  font-size: 12px;
  color: #6b7684;
`;

const PreviewTitle = styled.h3`
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #191f28;
  word-break: break-word;
`;

const PreviewContent = styled.div`
  padding: 12px;
  border-radius: 10px;
  background: #f9fafb;
  border: 1px solid #e5e8eb;
  font-size: 14px;
  line-height: 1.55;
  color: #333d4b;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 320px;
  overflow-y: auto;
`;

const ReasonBox = styled.div`
  font-size: 13px;
  color: #4e5968;
`;

const StatusLine = styled.div`
  padding: 12px;
  border-radius: 10px;
  background: #f2f4f6;
  font-size: 14px;
  font-weight: 500;
  color: #191f28;
`;

const EvalList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const EvalRow = styled.div`
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #e5e8eb;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const EvalHeader = styled.div`
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 500;
  color: #191f28;
`;

const Muted = styled.span`
  font-size: 12px;
  color: #6b7684;
  word-break: break-word;
`;

const Footer = styled.div`
  display: flex;
  justify-content: flex-end;
`;

const CloseButton = styled.button`
  padding: 10px 16px;
  border-radius: 10px;
  border: none;
  background: #191f28;
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
`;
