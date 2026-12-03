import styled from "styled-components";
import { useSearchParams } from "react-router-dom";
import WatchManagementSection from "@/components/mobile/alert/WatchManagementSection";
import { useHeader } from "@/context/HeaderContext";
import { DESKTOP_MEDIA, MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { PAGE_BOTTOM_SAFE_PADDING } from "@/styles/safeArea";
import type { WatchFilterParam, WatchFromParam } from "@/utils/watchJobs";

function parseFilterParam(raw: string | null): WatchFilterParam {
  if (raw === "library" || raw === "assignment") return raw;
  return "all";
}

function parseFromParam(raw: string | null): WatchFromParam | null {
  if (raw === "library" || raw === "lms") return raw;
  return null;
}

export default function MobileSmartWatchManagementPage() {
  const [searchParams] = useSearchParams();
  const initialFilter = parseFilterParam(searchParams.get("filter"));
  const fromContext = parseFromParam(searchParams.get("from"));

  useHeader({
    title: "빈자리·마감 알림",
    subHeader: null,
    hasback: true,
  });

  return (
    <Container as="main">
      <WatchManagementSection
        initialFilter={initialFilter}
        fromContext={fromContext}
      />
    </Container>
  );
}

const Container = styled.div`
  width: 100%;
  max-width: 600px;
  min-height: 100dvh;
  margin: 0 auto;
  box-sizing: border-box;
  padding: 16px ${MOBILE_PAGE_GUTTER} ${PAGE_BOTTOM_SAFE_PADDING};

  @media ${DESKTOP_MEDIA} {
    max-width: 1200px;
    padding: 24px 0 ${PAGE_BOTTOM_SAFE_PADDING};
  }
`;
