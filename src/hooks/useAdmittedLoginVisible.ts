import { useQuery } from "@tanstack/react-query";
import { searchNotices } from "@/apis/notices";
import {
  getAdmittedLoginPhase,
  isStudentNumberAvailable,
  STUDENT_NUMBER_NOTICE_CATEGORY,
  STUDENT_NUMBER_NOTICE_QUERY,
} from "@/utils/admittedLogin";

/** 로그인 화면에 합격자 로그인 진입 버튼을 보여줄지 결정한다. */
export default function useAdmittedLoginVisible(): boolean {
  const phase = getAdmittedLoginPhase();
  const { data, isError } = useQuery({
    queryKey: ["notices", "studentNumberNotice"],
    queryFn: () =>
      searchNotices(STUDENT_NUMBER_NOTICE_QUERY, STUDENT_NUMBER_NOTICE_CATEGORY),
    enabled: phase === "checkNotice",
    staleTime: 10 * 60 * 1000,
  });

  if (phase !== "checkNotice") return phase === "visible";
  // 공지를 확인하지 못했을 때는 학번이 없는 합격자가 막히지 않도록 노출한다.
  if (isError) return true;
  return data ? !isStudentNumberAvailable(data.data.contents) : false;
}
