import { useEffect, useState } from "react";
import styled from "styled-components";
import { CommunityBotPolicy, RoundupThemeRule } from "@/types/admin";

interface BotPolicyPanelProps {
  policy: CommunityBotPolicy | null;
  aiBoards: string[];
  allBoards: string[];
  saving: boolean;
  onSave: (next: CommunityBotPolicy) => void;
}

const BotPolicyPanel = ({
  policy,
  aiBoards,
  allBoards,
  saving,
  onSave,
}: BotPolicyPanelProps) => {
  const [draft, setDraft] = useState<CommunityBotPolicy | null>(policy);
  const [keywordInputs, setKeywordInputs] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(policy);
    setKeywordInputs(
      policy ? policy.roundupThemes.map((t) => t.keywords.join(", ")) : [],
    );
    setErrorMsg(null);
  }, [policy]);

  if (!draft) {
    return <EmptyBox>운영 정책을 불러오는 중입니다.</EmptyBox>;
  }

  const boardOptions =
    aiBoards.length > 0 ? aiBoards : allBoards.length > 0 ? allBoards : ["정보게시판"];

  const updateTheme = (idx: number, patch: Partial<RoundupThemeRule>) => {
    const nextThemes = draft.roundupThemes.map((t, i) =>
      i === idx ? { ...t, ...patch } : t,
    );
    setDraft({ ...draft, roundupThemes: nextThemes });
  };

  const addTheme = () => {
    setDraft({
      ...draft,
      roundupThemes: [
        ...draft.roundupThemes,
        {
          theme: "",
          boardCategory: boardOptions[0],
          keywords: [],
          defaultRagQuery: "",
        },
      ],
    });
    setKeywordInputs([...keywordInputs, ""]);
  };

  const removeTheme = (idx: number) => {
    setDraft({
      ...draft,
      roundupThemes: draft.roundupThemes.filter((_, i) => i !== idx),
    });
    setKeywordInputs(keywordInputs.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    if (draft.aiPushScoreThreshold < draft.aiPostScoreThreshold) {
      setErrorMsg("푸시 점수 컷은 단독 발행 점수 컷 이상이어야 합니다.");
      return;
    }

    const sanitizedThemes: RoundupThemeRule[] = [];
    for (let i = 0; i < draft.roundupThemes.length; i += 1) {
      const t = draft.roundupThemes[i];
      const theme = t.theme.trim();
      const keywords = (keywordInputs[i] || "")
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      if (!theme) {
        setErrorMsg(`${i + 1}번째 테마 이름을 입력해 주세요.`);
        return;
      }
      if (keywords.length === 0) {
        setErrorMsg(`"${theme}" 테마에 키워드를 1개 이상 입력해 주세요.`);
        return;
      }
      sanitizedThemes.push({
        theme,
        boardCategory: t.boardCategory || boardOptions[0],
        keywords,
        defaultRagQuery: t.defaultRagQuery.trim(),
      });
    }

    setErrorMsg(null);
    onSave({ ...draft, roundupThemes: sanitizedThemes });
  };

  return (
    <Wrapper>
      <Card>
        <TitleGroup>
          <Title>익명 학생 봇 정책</Title>
          <Desc>
            하루 발행량과 활동 시간대를 정합니다. 저장하면 다음 실행부터 바로 적용돼요.
          </Desc>
        </TitleGroup>
        <Grid>
          <Field>
            <Label>일일 최대 글 수</Label>
            <Input
              type="number"
              min={0}
              max={50}
              value={draft.dailyPostLimit}
              onChange={(e) =>
                setDraft({ ...draft, dailyPostLimit: Number(e.target.value) || 0 })
              }
            />
            <Hint>하루에 올릴 수 있는 최대 개수</Hint>
          </Field>
          <Field>
            <Label>캠퍼스 소식 비중 (%)</Label>
            <Input
              type="number"
              min={0}
              max={100}
              value={draft.campusFactRatio}
              onChange={(e) =>
                setDraft({ ...draft, campusFactRatio: Number(e.target.value) || 0 })
              }
            />
            <Hint>나머지는 일상·잡담 글로 작성</Hint>
          </Field>
          <Field>
            <Label>활동 시작 시각 (0~23)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={draft.activeStartHour}
              onChange={(e) =>
                setDraft({ ...draft, activeStartHour: Number(e.target.value) || 0 })
              }
            />
            <Hint>예: 8시 시작</Hint>
          </Field>
          <Field>
            <Label>활동 종료 시각 (0~23)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={draft.activeEndHour}
              onChange={(e) =>
                setDraft({ ...draft, activeEndHour: Number(e.target.value) || 0 })
              }
            />
            <Hint>예: 2시면 새벽 2시까지 허용</Hint>
          </Field>
        </Grid>
      </Card>

      <Card>
        <TitleGroup>
          <Title>횃불이 AI 정책</Title>
          <Desc>
            학교 공지·이슈를 얼마나 엄격하게 골라 올릴지 기준 점수와 간격을 정합니다.
          </Desc>
        </TitleGroup>
        <Grid>
          <Field>
            <Label>일일 최대 발행 수</Label>
            <Input
              type="number"
              min={0}
              max={20}
              value={draft.aiDailyPostLimit}
              onChange={(e) =>
                setDraft({ ...draft, aiDailyPostLimit: Number(e.target.value) || 0 })
              }
            />
            <Hint>하루에 올릴 최대 요약 글 수</Hint>
          </Field>
          <Field>
            <Label>최소 발행 간격 (분)</Label>
            <Input
              type="number"
              min={0}
              max={720}
              value={draft.aiMinGapMinutes}
              onChange={(e) =>
                setDraft({ ...draft, aiMinGapMinutes: Number(e.target.value) || 0 })
              }
            />
            <Hint>연속 발행 방지를 위한 대기 시간</Hint>
          </Field>
          <Field>
            <Label>단독 발행 기준 점수</Label>
            <Input
              type="number"
              min={50}
              max={95}
              value={draft.aiPostScoreThreshold}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  aiPostScoreThreshold: Number(e.target.value) || 50,
                })
              }
            />
            <Hint>100점 만점 중 이 점수 이상만 발행</Hint>
          </Field>
          <Field>
            <Label>푸시 연동 기준 점수</Label>
            <Input
              type="number"
              min={50}
              max={100}
              value={draft.aiPushScoreThreshold}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  aiPushScoreThreshold: Number(e.target.value) || 50,
                })
              }
            />
            <Hint>단독 발행 기준 이상으로 설정</Hint>
          </Field>
          <Field>
            <Label>활동 시작 시각 (0~23)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={draft.aiActiveStartHour}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  aiActiveStartHour: Number(e.target.value) || 0,
                })
              }
            />
          </Field>
          <Field>
            <Label>활동 종료 시각 (0~23)</Label>
            <Input
              type="number"
              min={0}
              max={23}
              value={draft.aiActiveEndHour}
              onChange={(e) =>
                setDraft({ ...draft, aiActiveEndHour: Number(e.target.value) || 0 })
              }
            />
          </Field>
        </Grid>
      </Card>

      <Card>
        <HeaderRow>
          <TitleGroup>
            <Title>묶음 요약 테마 설정</Title>
            <Desc>
              비슷한 공지가 2건 이상 모이면 한 글로 묶어 올립니다. 위에서 아래 순서로 먼저 매칭돼요.
            </Desc>
          </TitleGroup>
          <SmallButton type="button" onClick={addTheme}>
            테마 추가
          </SmallButton>
        </HeaderRow>

        {draft.roundupThemes.length === 0 ? (
          <Muted>등록된 테마가 없습니다.</Muted>
        ) : (
          <ThemeList>
            {draft.roundupThemes.map((t, idx) => (
              <ThemeRow key={`${idx}-${t.boardCategory}`}>
                <ThemeTop>
                  <Input
                    value={t.theme}
                    placeholder="테마명 (예: 새내기/신입생)"
                    onChange={(e) => updateTheme(idx, { theme: e.target.value })}
                  />
                  <Select
                    value={t.boardCategory}
                    onChange={(e) =>
                      updateTheme(idx, { boardCategory: e.target.value })
                    }
                  >
                    {Array.from(new Set([...boardOptions, t.boardCategory])).map(
                      (b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ),
                    )}
                  </Select>
                  <RemoveButton type="button" onClick={() => removeTheme(idx)}>
                    삭제
                  </RemoveButton>
                </ThemeTop>
                <Input
                  value={keywordInputs[idx] || ""}
                  placeholder="키워드 (쉼표 구분, 예: 신입생, 새내기, 입학)"
                  onChange={(e) => {
                    const next = [...keywordInputs];
                    next[idx] = e.target.value;
                    setKeywordInputs(next);
                  }}
                />
                <Input
                  value={t.defaultRagQuery}
                  placeholder="함께 찾아볼 학교 규정 검색어 (선택)"
                  onChange={(e) =>
                    updateTheme(idx, { defaultRagQuery: e.target.value })
                  }
                />
              </ThemeRow>
            ))}
          </ThemeList>
        )}
      </Card>

      {errorMsg && <ErrorText>{errorMsg}</ErrorText>}

      <SaveBar>
        <SaveButton type="button" disabled={saving} onClick={handleSubmit}>
          {saving ? "저장 중..." : "운영 정책 저장"}
        </SaveButton>
      </SaveBar>
    </Wrapper>
  );
};

export default BotPolicyPanel;

const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 16px;
  background: #ffffff;
  border: 1px solid #e5e8eb;
`;

const HeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const TitleGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const Title = styled.h3`
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #191f28;
`;

const Desc = styled.p`
  margin: 0;
  font-size: 12px;
  color: #6b7684;
`;

const Hint = styled.span`
  font-size: 11px;
  color: #8b95a1;
`;

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

const Label = styled.label`
  font-size: 12px;
  color: #4e5968;
`;

const Input = styled.input`
  width: 100%;
  box-sizing: border-box;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 13px;
  color: #191f28;
`;

const Select = styled.select`
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid #d1d6db;
  font-size: 13px;
  color: #191f28;
  background: #ffffff;
`;

const ThemeList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const ThemeRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 12px;
  background: #f9fafb;
`;

const ThemeTop = styled.div`
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 8px;
`;

const SmallButton = styled.button`
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid #d1d6db;
  background: #ffffff;
  color: #191f28;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const RemoveButton = styled.button`
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid #f3c6cb;
  background: #ffffff;
  color: #d93025;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
`;

const SaveBar = styled.div`
  display: flex;
  justify-content: flex-end;
`;

const SaveButton = styled.button`
  padding: 12px 20px;
  border-radius: 12px;
  border: none;
  background: #191f28;
  color: #ffffff;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

const EmptyBox = styled.div`
  padding: 24px;
  text-align: center;
  color: #6b7684;
  font-size: 14px;
`;

const Muted = styled.span`
  font-size: 13px;
  color: #6b7684;
`;

const ErrorText = styled.p`
  margin: 0;
  font-size: 13px;
  color: #d93025;
`;
