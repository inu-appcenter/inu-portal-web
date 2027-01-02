// AiGallery.tsx
import { useEffect, useState } from "react";
import styled from "styled-components";
import { result } from "@/apis/genTorch";
import useUserStore from "@/stores/useUserStore";
import { getFires } from "@/apis/fires";
import { mixpanelTrack } from "@/utils/mixpanel";

interface ImageRequest {
  id: string;
  status: string;
  b64_img?: string;
  request_ahead?: number;
  eta: number;
  prompt: string;
  isLoading: boolean;
  canRefresh: boolean;
}

type AiGalleryProps = {
  newImageGenerated: boolean;
};

export default function AiGallery({ newImageGenerated }: AiGalleryProps) {
  const [imageRequests, setImageRequests] = useState<ImageRequest[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const { tokenInfo } = useUserStore();

  useEffect(() => {
    if (tokenInfo.accessToken) {
      fetchImageRequests();
    }
  }, [page, tokenInfo, newImageGenerated]);

  // ETA 감소를 위한 useEffect
  useEffect(() => {
    const interval = setInterval(() => {
      setImageRequests((prevRequests) =>
        prevRequests.map((req) => {
          if (
            (req.status === "generating" || req.status === "queued") &&
            req.eta > 0
          ) {
            const newEta = req.eta - 1;
            if (newEta <= 0) {
              // ETA가 0 이하가 되면 canRefresh를 true로 설정
              return { ...req, eta: 0, canRefresh: true };
            }
            return { ...req, eta: newEta };
          }
          return req;
        }),
      );
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const fetchImageRequests = async () => {
    try {
      const response = await getFires(page);
      const { fires, pages } = response.data;
      setTotalPages(pages);

      const initialRequests = fires.map(
        (fire: { request_id: string; prompt: string }) => ({
          id: fire.request_id,
          status: "loading",
          prompt: fire.prompt,
          eta: 0,
          isLoading: true,
          canRefresh: false,
        }),
      );
      setImageRequests(initialRequests);

      // 각 요청별로 result 함수 호출
      initialRequests.forEach((req: ImageRequest) =>
        fetchResultForRequest(req),
      );
    } catch (error) {
      mixpanelTrack.agentBridgeFailed("AI 갤러리 조회 실패", {
        bridgeAction: "getFires",
        stage: "서버_동기화",
        errorMessage: error,
      });
      console.error("Error fetching image requests:", error);
    }
  };

  const fetchResultForRequest = async (req: ImageRequest) => {
    try {
      // API 호출
      setImageRequests((prevRequests) =>
        prevRequests.map((r) =>
          r.id === req.id ? { ...r, isLoading: true, canRefresh: false } : r,
        ),
      );

      const response = await result(req.id);
      if (response.status === 201) {
        const b64Img = response.body.b64_img;
        setImageRequests((prevRequests) =>
          prevRequests.map((r) =>
            r.id === req.id
              ? {
                  ...r,
                  status: "success",
                  b64_img: b64Img,
                  isLoading: false,
                  canRefresh: false,
                }
              : r,
          ),
        );
      } else if (response.status === 202 || response.status === 203) {
        setImageRequests((prevRequests) =>
          prevRequests.map((r) =>
            r.id === req.id
              ? {
                  ...r,
                  status: response.body.status,
                  request_ahead: response.body.requests_ahead,
                  eta: response.body.eta ?? 0,
                  isLoading: false,
                  canRefresh: false,
                }
              : r,
          ),
        );
      } else {
        setImageRequests((prevRequests) =>
          prevRequests.map((r) =>
            r.id === req.id
              ? {
                  ...r,
                  status: "not_found",
                  isLoading: false,
                  canRefresh: false,
                }
              : r,
          ),
        );
      }
    } catch (error) {
      console.error(`Error fetching result for request ${req.id}:`, error);
    }
  };

  const handlePageClick = (pageNumber: number) => {
    setPage(pageNumber);
  };
  const getPageNumbers = () => {
    const maxPagesToShow = 5;
    let startPage = Math.max(1, page - 2);
    const endPage = Math.min(totalPages, startPage + maxPagesToShow - 1);

    if (endPage - startPage < maxPagesToShow - 1) {
      startPage = Math.max(1, endPage - maxPagesToShow + 1);
    }

    return Array.from(
      { length: endPage - startPage + 1 },
      (_, i) => startPage + i,
    );
  };

  return (
    <AiGalleryWrapper>
      <GalleryWrapper>
        {imageRequests.map((req) => (
          <ImageContainer key={req.id}>
            <PromptText>{req.prompt}</PromptText>
            {req.isLoading ? (
              <Skeleton />
            ) : req.status === "success" && req.b64_img ? (
              <>
                <img
                  src={`data:image/png;base64,${req.b64_img}`}
                  alt="AI 생성 이미지"
                />
                <a
                  href={`data:image/png;base64,${req.b64_img}`}
                  download={`${req.prompt}.png`}
                  className="save-button"
                >
                  이미지 저장
                </a>
              </>
            ) : (
              <GalleryStatus>
                {req.status === "queued" || req.status === "generating" ? (
                  <>
                    <p>{req.status === "queued" ? "대기 중" : "생성 중"}</p>
                    <p>대기열: {req.request_ahead}</p>
                    {req.eta > 0 ? (
                      <p>예상 완료 시간: {Math.trunc(req.eta)}초</p>
                    ) : (
                      req.canRefresh && (
                        <SmallRefreshButton
                          onClick={() => fetchResultForRequest(req)}
                        >
                          확인!
                        </SmallRefreshButton>
                      )
                    )}
                  </>
                ) : (
                  <p>이미지를 찾을 수 없습니다</p>
                )}
              </GalleryStatus>
            )}
          </ImageContainer>
        ))}
      </GalleryWrapper>
      <PaginationWrapper>
        <NavButton disabled={page === 1} onClick={() => handlePageClick(1)}>
          {"<<"}
        </NavButton>
        <NavButton
          disabled={page === 1}
          onClick={() => handlePageClick(page - 1)}
        >
          {"<"}
        </NavButton>

        {getPageNumbers().map((pageNumber) => (
          <PageNumber
            key={pageNumber}
            $active={pageNumber === page}
            onClick={() => handlePageClick(pageNumber)}
          >
            {pageNumber}
          </PageNumber>
        ))}

        <NavButton
          disabled={page === totalPages}
          onClick={() => handlePageClick(page + 1)}
        >
          {">"}
        </NavButton>
        <NavButton
          disabled={page === totalPages}
          onClick={() => handlePageClick(totalPages)}
        >
          {">>"}
        </NavButton>
      </PaginationWrapper>
    </AiGalleryWrapper>
  );
}

const AiGalleryWrapper = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
`;

const GalleryWrapper = styled.div`
  display: grid;
  grid-template-columns: repeat(2, 1fr); /* 2x2 grid */
  grid-template-rows: repeat(2, 1fr);
  gap: 20px;
  @media (min-width: 768px) {
    gap: 40px;
  }
`;

const PromptText = styled.p`
  font-size: 14px;
  color: var(--text-inverse);
  text-align: center;
`;

const Skeleton = styled.div`
  background-color: var(--gray-200);
  border-radius: 12px;
  animation: pulse 1.5s infinite ease-in-out;
  @media (min-width: 768px) {
    width: 280px;
    height: 280px;
  }
  @media (max-width: 768px) {
    width: 140px;
    height: 140px;
  }

  @keyframes pulse {
    0% {
      opacity: 1;
    }
    50% {
      opacity: 0.4;
    }
    100% {
      opacity: 1;
    }
  }
`;

const ImageContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;

  img {
    @media (min-width: 768px) {
      width: 280px;
      height: 280px;
    }
    @media (max-width: 768px) {
      width: 140px;
      height: 140px;
    }
    border-radius: 12px;
    box-shadow: 0px 4px 8px rgba(0, 0, 0, 0.2);
  }

  .save-button {
    margin-top: 8px;
    padding: 5px 10px;
    font-size: 14px;
    background-color: rgb(109, 77, 199);
    color: var(--text-inverse);
    border: none;
    border-radius: 8px;
    text-decoration: none;

    &:hover {
      background-color: rgb(88, 54, 165);
    }
  }
`;

const GalleryStatus = styled.div`
  @media (min-width: 768px) {
    width: 280px;
    height: 280px;
  }
  @media (max-width: 768px) {
    width: 140px;
    height: 140px;
  }
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background-color: rgb(109, 77, 199);
  border-radius: 12px;
  padding: 8px;
  text-align: center;

  p {
    margin: 5px 0;
    font-size: 14px;
    color: var(--text-inverse);
  }
`;

const SmallRefreshButton = styled.button`
  padding: 5px 10px;
  font-size: 14px;
  background-color: var(--bg-base);
  color: rgb(109, 77, 199);
  border: none;
  border-radius: 8px;
  margin-top: 10px;
`;

const PaginationWrapper = styled.div`
  max-width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 8px;
`;

const PageNumber = styled.button<{ $active: boolean }>`
  padding: 8px 12px;
  font-size: 16px;
  background-color: ${(props) => (props.$active ? "rgb(109, 77, 199)" : "var(--bg-base)")};
  color: ${(props) => (props.$active ? "var(--text-inverse)" : "var(--text-secondary)")};
  border: none;
  border-radius: 6px;
  cursor: pointer;
`;

const NavButton = styled.button`
  padding: 8px 12px;
  font-size: 16px;
  background-color: var(--bg-base);
  color: var(--text-secondary);
  border: none;
  border-radius: 6px;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;
