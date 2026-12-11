import styled from "styled-components";
import { typography } from "@/styles/typography";

export const ShuttleWrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 560px;
  margin: 0 auto;
  padding-bottom: 24px;
`;

export const ShuttleCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border: 1px solid var(--border-default);
  border-radius: 16px;
  background: var(--bg-base);
`;

export const ShuttleCardTitle = styled.h2`
  ${typography.title3}
  margin: 0;
  color: var(--text-primary);
`;

export const ShuttleMeta = styled.p`
  ${typography.body2}
  margin: 0;
  color: var(--gray-700);
  word-break: keep-all;
`;

export const NextBanner = styled.p<{ $tone: "brand" | "muted" }>`
  ${typography.heading3}
  margin: 0;
  padding: 12px 14px;
  border-radius: 12px;
  background: ${({ $tone }) =>
    $tone === "brand" ? "var(--bg-brand)" : "var(--bg-muted)"};
  color: ${({ $tone }) =>
    $tone === "brand" ? "var(--text-brand)" : "var(--gray-700)"};
  word-break: keep-all;
`;

export const StopList = styled.ol`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  ${typography.body2}
  color: var(--text-secondary);

  li:not(:last-child)::after {
    content: "→";
    margin-left: 6px;
    color: var(--gray-500);
  }
`;

export const NoteList = styled.ul`
  margin: 0;
  padding-left: 18px;
  ${typography.body2}
  color: var(--gray-700);
  word-break: keep-all;
`;
