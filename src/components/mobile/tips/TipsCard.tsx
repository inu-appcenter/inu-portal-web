import { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/constants/routes";
import styled from "styled-components";
import { Post } from "@/types/posts";
import { DepartmentNotice, Notice } from "@/types/notices";
import { heartBlue as heart } from "@/resources/assets/icons/posts";
import { torchAiLogo } from "@/resources/assets/illustrations/ai";
import { CouncilNotice } from "@/types/councilNotices";
import { FaEye } from "react-icons/fa";
import { Notification } from "@/types/members";
import notificationCategory from "../../../resources/strings/notificationCategory.ts"; // FontAwesome 눈 아이콘

interface TipsCardContainerProps {
  post?: Post;
  notice?: Notice;
  deptNotice?: DepartmentNotice;
  councilNotice?: CouncilNotice;
  notification?: Notification;
  viewMode: "grid" | "list";
  docType: string;
  isEditing?: boolean;
  /** 신고/차단/숨기기 메뉴 (게시글 카드에서만 노출) */
  moderationMenu?: ReactNode;
}

export default function ({
  post,
  notice,
  deptNotice,
  councilNotice,
  notification,
  viewMode,
  docType,
  isEditing,
  moderationMenu,
}: TipsCardContainerProps) {
  const navigate = useNavigate();

  const handleDocumentClick = () => {
    if (isEditing) return;
    if (docType === "NOTICE") {
      if (notice?.id) {
        navigate(ROUTES.BOARD.NOTICE_DETAIL(notice.id));
      } else if (notice?.url) {
        window.open(
          notice.url.startsWith("http") ? notice.url : `https://${notice.url}`,
          "_blank",
        );
      }
    } else if (docType === "DEPT_NOTICE") {
      deptNotice && window.open(deptNotice.url, "_blank");
    } else if (docType === "COUNCILNOTICE") {
      councilNotice && navigate(`/councilnoticedetail?id=${councilNotice.id}`);
    } else {
      post && navigate(ROUTES.BOARD.TIPS_DETAIL(post.id));
    }
  };

  const isOfficialAi = post?.writer === "횃불이 AI";

  const handleAlertClick = () => {
    navigate(ROUTES.BOARD.DEPT_NOTICE);
  };

  return (
    <>
      {viewMode == "grid" ? (
        <>
          {post && (
            <TipsCardGridWrapper onClick={handleDocumentClick} $isOfficialAi={isOfficialAi}>
              <GridTopWrapper>
                <CategoryRow>
                  <Category>{post.category}</Category>
                  {moderationMenu}
                </CategoryRow>
              </GridTopWrapper>

              <GridBottomWrapper>
                <GridTitle>{post.title}</GridTitle>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="like-comment">
                    <img src={heart} alt="" />
                    <span>{post.like}</span>
                    <span></span>
                    <span>댓글</span>
                    <span>{post.replyCount}</span>
                  </span>
                  <span className={isOfficialAi ? "writer ai-writer" : "writer"}>
                    {isOfficialAi && <AiMiniIcon src={torchAiLogo} alt="" />}
                    {post.writer}
                  </span>
                </LikeCommentWriterWrapper>
              </GridBottomWrapper>
            </TipsCardGridWrapper>
          )}
          {notice && (
            <TipsCardGridWrapper onClick={handleDocumentClick}>
              <GridTopWrapper>
                <GridTopTopWrapper>
                  <Category>{notice.category}</Category>
                  <Date>{notice.createDate}</Date>
                </GridTopTopWrapper>
                <GridTitle>{notice.title}</GridTitle>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="writer">{notice.writer}</span>
                </LikeCommentWriterWrapper>
              </GridTopWrapper>
            </TipsCardGridWrapper>
          )}

          {deptNotice && (
            <TipsCardGridWrapper onClick={handleDocumentClick}>
              <GridTopWrapper>
                <GridTopTopWrapper>
                  <Category>{deptNotice.department}</Category>
                  <Date>{deptNotice.createDate}</Date>
                </GridTopTopWrapper>
                <GridTitle>{deptNotice.title}</GridTitle>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="view">
                    <FaEye />
                    {deptNotice.view}
                  </span>{" "}
                </LikeCommentWriterWrapper>
              </GridTopWrapper>
            </TipsCardGridWrapper>
          )}

          {councilNotice && (
            <TipsCardGridWrapper onClick={handleDocumentClick}>
              <GridTopWrapper>
                <GridTopTopWrapper>
                  <Category>{"총학생회"}</Category>
                  <Date>{councilNotice.createDate}</Date>
                </GridTopTopWrapper>
                <Content>{councilNotice.content}</Content>
              </GridTopWrapper>
              <GridLine />
              <GridBottomWrapper>
                <GridTitle>{councilNotice.title}</GridTitle>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="like-comment">
                    <span>조회수</span>
                    <span>{councilNotice.view}</span>
                  </span>
                </LikeCommentWriterWrapper>
              </GridBottomWrapper>
            </TipsCardGridWrapper>
          )}
        </>
      ) : (
        <>
          {post && (
            <TipsCardListWrapper onClick={handleDocumentClick} $isOfficialAi={isOfficialAi}>
              <ListLeftWrapper>
                <Category>{post.category}</Category>
              </ListLeftWrapper>
              {/*<ListLine />*/}
              <ListRightWrapper>
                <ListTitle>{post.title}</ListTitle>
                <Content>{post.content}</Content>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="like-comment">
                    <img src={heart} alt="" />
                    <span>{post.like}</span>
                    <span></span>
                    <span>댓글</span>
                    <span>{post.replyCount}</span>
                  </span>
                  <WriterRow>
                    <span className={isOfficialAi ? "writer ai-writer" : "writer"}>
                      {isOfficialAi && <AiMiniIcon src={torchAiLogo} alt="" />}
                      {post.writer}
                    </span>
                    {moderationMenu}
                  </WriterRow>
                </LikeCommentWriterWrapper>
              </ListRightWrapper>
            </TipsCardListWrapper>
          )}
          {notice && (
            <TipsCardListWrapper onClick={handleDocumentClick}>
              <ListLeftWrapper>
                <Category>{notice.category}</Category>
                <Date>{notice.createDate}</Date>
              </ListLeftWrapper>
              {/*<ListLine />*/}
              <ListRightWrapper>
                <ListTitle>{notice.title}</ListTitle>
                <Content></Content>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="writer">{notice.writer}</span>
                </LikeCommentWriterWrapper>
              </ListRightWrapper>
            </TipsCardListWrapper>
          )}

          {deptNotice && (
            <DeptNoticeCardListWrapper onClick={handleDocumentClick}>
              <ListTitle>{deptNotice.title}</ListTitle>
              <DateViewWrapper>
                <Date>{deptNotice.createDate}</Date>
                <span className="view">
                  <FaEye />
                  {deptNotice.view}
                </span>
              </DateViewWrapper>
            </DeptNoticeCardListWrapper>
          )}
          {councilNotice && (
            <TipsCardListWrapper onClick={handleDocumentClick}>
              <ListLeftWrapper>
                <Category>{"총학생회"}</Category>
                <Date>{councilNotice.createDate}</Date>
              </ListLeftWrapper>
              {/*<ListLine />*/}
              <ListRightWrapper>
                <ListTitle>{councilNotice.title}</ListTitle>
                <Content>{councilNotice.content}</Content>
                <LikeCommentWriterWrapper viewMode={viewMode}>
                  <span className="like-comment">
                    <span>조회수</span>
                    <span>{councilNotice.view}</span>
                  </span>
                </LikeCommentWriterWrapper>
              </ListRightWrapper>
            </TipsCardListWrapper>
          )}

          {notification && (
            <TipsCardListWrapper onClick={handleAlertClick}>
              <ListLeftWrapper>
                <Category>
                  {notificationCategory?.[notification.type] ?? "알림"}
                </Category>
              </ListLeftWrapper>
              {/*<ListLine />*/}
              <ListRightWrapper>
                <ListTitle>{notification.title}</ListTitle>
                <Content>{notification.body}</Content>
              </ListRightWrapper>
            </TipsCardListWrapper>
          )}
        </>
      )}
    </>
  );
}

const CategoryRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
`;

const WriterRow = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
`;

const Category = styled.div`
  font-size: 14px;
  font-weight: 500;
  color: var(--interactive-primary);
  width: fit-content;

  border-bottom: 2px solid var(--border-brand);
  padding-bottom: 2px;
`;

const Date = styled.div`
  font-size: 14px;
  font-weight: 700;
  color: var(--text-brand);
`;

const ListTitle = styled.div`
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
`;

const GridTitle = styled.div`
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
  flex: 1;
  text-align: center;
  //background: red;
  word-break: keep-all;

  display: -webkit-box;
  -webkit-line-clamp: 4; // 최대 4줄
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Content = styled.div`
  flex: 1;
  font-size: 10px;
  font-weight: 500;
  color: var(--text-tertiary);
`;

const LikeCommentWriterWrapper = styled.div<{ viewMode: "grid" | "list" }>`
  align-self: flex-end;
  justify-self: end;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;

  .like-comment {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    font-weight: 500;

    img {
      height: 10px;
    }
  }

  .writer {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 10px;
    font-weight: 500;
    color: var(--text-primary);
    padding: 2px 8px;
    background-color: var(--bg-brand);
    border-radius: 8px;

    /* grid 모드일 때만 적용 */
    ${(props) =>
    props.viewMode === "grid" &&
    `
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 68px;
    `}
  }

  .ai-writer {
    font-weight: 600;
    background: rgba(255, 255, 255, 0.85);
    border: 1px solid var(--border-default);
  }

  .view {
    font-size: 10px;
    font-weight: 500;
    color: var(--text-primary);
    padding: 2px 8px;
    background-color: var(--bg-brand);
    border-radius: 8px;

    display: flex;
    justify-content: center;
    align-items: center;
    gap: 4px;

    color: gray;
  }
`;

const AiMiniIcon = styled.img`
  width: 13px;
  height: 13px;
  object-fit: contain;
  flex-shrink: 0;
`;

const TipsCardGridWrapper = styled.div<{ $isOfficialAi?: boolean }>`
  height: 140px;
  //width: 100%;
  width: 160px;
  border: ${({ $isOfficialAi }) =>
    $isOfficialAi
      ? "1px solid rgba(64, 113, 185, 0.35)"
      : "2px solid var(--border-brand)"};
  background: ${({ $isOfficialAi }) =>
    $isOfficialAi
      ? "linear-gradient(270deg, var(--bg-brand) 0%, var(--blue-50) 67.31%, var(--border-warn-subtle) 100%)"
      : "transparent"};
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  padding: 10px;
  box-sizing: border-box;
  margin: 8px auto;
`;

const GridTopWrapper = styled.div`
  padding: 4px;
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
`;

const GridTopTopWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
`;

const GridLine = styled.div`
  width: 100%;
  border: 1px solid var(--border-brand);
`;

const GridBottomWrapper = styled.div`
  position: relative;
  padding: 8px;
  flex: 2;
  display: flex;
  flex-direction: column;
`;

const TipsCardListWrapper = styled.div<{ $isOfficialAi?: boolean }>`
  height: fit-content;
  width: 100%;
  box-sizing: border-box;
  border: ${({ $isOfficialAi }) =>
    $isOfficialAi
      ? "1px solid rgba(64, 113, 185, 0.35)"
      : "2px solid var(--border-brand)"};
  background: ${({ $isOfficialAi }) =>
    $isOfficialAi
      ? "linear-gradient(270deg, var(--bg-brand) 0%, var(--blue-50) 67.31%, var(--border-warn-subtle) 100%)"
      : "transparent"};
  border-radius: 10px;
  display: flex;
`;

const ListLeftWrapper = styled.div`
  padding-left: 12px;
  box-sizing: border-box;
  flex: 3;
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  border-right: 2px solid var(--border-brand); // 오른쪽 경계선 추가
`;

const ListRightWrapper = styled.div`
  height: 100%;
  box-sizing: border-box;
  position: relative;
  padding: 8px;
  flex: 7;
  display: flex;
  flex-direction: column;
  gap: 4px;
`;

const DeptNoticeCardListWrapper = styled.div`
  height: fit-content;
  min-height: 80px;
  width: 100%;
  box-sizing: border-box;
  border: 2px solid var(--border-brand);
  border-radius: 10px;
  box-sizing: border-box;
  padding: 8px;
  flex: 7;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
`;

const DateViewWrapper = styled.div`
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-between;
  gap: 4px;

  .like-comment {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 10px;
    font-weight: 500;

    img {
      height: 10px;
    }
  }

  .view {
    font-size: 10px;
    font-weight: 500;
    color: var(--text-primary);
    padding: 2px 8px;
    background-color: var(--bg-brand);
    border-radius: 8px;

    display: flex;
    justify-content: center;
    align-items: center;
    gap: 4px;

    color: gray;
  }
`;
