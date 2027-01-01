import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import AdminLayout from "@/components/admin/AdminLayout";
import DataProposalPanel from "@/components/admin/DataProposalPanel";
import DataVerifyTargetPanel from "@/components/admin/DataVerifyTargetPanel";
import { ROUTES } from "@/constants/routes";
import { useHeader } from "@/context/HeaderContext";
import useUserStore from "@/stores/useUserStore";
import { MOBILE_PAGE_GUTTER } from "@/styles/responsive";
import { isAdminUser } from "@/types/admin";

type DataVerifyTab = "proposals" | "targets";

export default function MobileAdminDataVerifyPage() {
  const navigate = useNavigate();
  const { tokenInfo, userInfo } = useUserStore();

  const [activeTab, setActiveTab] = useState<DataVerifyTab>("proposals");
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  useHeader({ title: "데이터 검증 관리" });

  useEffect(() => {
    const hasStoredToken = Boolean(localStorage.getItem("tokenInfo"));
    if (!tokenInfo.accessToken && !hasStoredToken) {
      navigate(ROUTES.HOME, { replace: true });
      return;
    }
    if (tokenInfo.accessToken && userInfo.role && !isAdminUser(userInfo.role)) {
      navigate(ROUTES.HOME, { replace: true });
    }
  }, [navigate, tokenInfo.accessToken, userInfo.role]);

  useEffect(() => {
    if (!noticeMessage) return;
    const timer = window.setTimeout(() => setNoticeMessage(null), 3500);
    return () => window.clearTimeout(timer);
  }, [noticeMessage]);

  return (
    <AdminLayout>
      <PageWrapper>
        {noticeMessage && (
          <NoticeBanner role="status">{noticeMessage}</NoticeBanner>
        )}

        <TabBar role="tablist" aria-label="데이터 검증 관리 탭">
          <TabButton
            type="button"
            role="tab"
            aria-selected={activeTab === "proposals"}
            $active={activeTab === "proposals"}
            onClick={() => setActiveTab("proposals")}
          >
            제안 검토
          </TabButton>
          <TabButton
            type="button"
            role="tab"
            aria-selected={activeTab === "targets"}
            $active={activeTab === "targets"}
            onClick={() => setActiveTab("targets")}
          >
            점검 타깃
          </TabButton>
        </TabBar>

        {activeTab === "proposals" ? (
          <DataProposalPanel onNotice={setNoticeMessage} />
        ) : (
          <DataVerifyTargetPanel onNotice={setNoticeMessage} />
        )}
      </PageWrapper>
    </AdminLayout>
  );
}

const PageWrapper = styled.div`
  min-height: 100%;
  padding: 16px ${MOBILE_PAGE_GUTTER} calc(40px + var(--native-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const NoticeBanner = styled.div`
  padding: 12px 14px;
  border-radius: 12px;
  background: var(--bg-subtle);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
`;

const TabBar = styled.div`
  display: flex;
  gap: 8px;
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: 8px;
`;

const TabButton = styled.button<{ $active: boolean }>`
  min-height: 36px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  background: ${({ $active }) =>
    $active ? "var(--interactive-primary)" : "transparent"};
  color: ${({ $active }) =>
    $active ? "var(--text-on-brand)" : "var(--text-secondary)"};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;
