import tokenInstance from "@/apis/tokenInstance";
import { StudentInfo, StudentInfoResponse } from "@/types/portal";
import { AcademicInfoData } from "@/apis/mobileAgentBridge";

/**
 * 모바일 앱 브릿지에서 반환된 AcademicInfoData를 StudentInfo 형식으로 변환합니다.
 */
export function adaptAcademicInfoToStudentInfo(data: AcademicInfoData): StudentInfo {
  const raw = data.rawFields || {};
  const display = data.displayFields || {};
  const ext = data as unknown as Record<string, unknown>;
  const getExt = (key: string) =>
    typeof ext[key] === "string" || typeof ext[key] === "number" ? String(ext[key]) : "";

  return {
    studentId: data.studentId || raw.stuno || "",
    koreanName: data.koreanName || raw.korNm || "",
    englishName: getExt("englishName") || raw.engNm || "",
    genderCode: raw.genGbn || "",
    genderName:
      getExt("genderName") ||
      getExt("gender") ||
      display["성별"] ||
      (raw.genGbn === "1" ? "남" : raw.genGbn === "2" ? "여" : ""),
    birthDate: getExt("birthDate") || raw.birthDt || display["생년월일"] || "",
    mobilePhone: getExt("mobilePhone") || raw.handpNo || display["휴대전화"] || "",
    nationalityCode: raw.natGbn || "",
    nationalityName: getExt("nationalityName") || display["국적"] || "",
    residentRegistrationNumberMasked: display["주민등록번호(마스킹)"] || "******-*******",

    enrollmentStatusCode: raw.schregStGbn || "",
    enrollmentStatusName: data.enrollmentStatus || display["학적 상태"] || "재학",
    courseCode: raw.corsGbn || "",
    courseName: getExt("courseName") || display["과정"] || "학사",
    collegeGroupCode: raw.colgGrscCd || "",
    collegeGroupName: "",
    collegeCode: raw.colgCd || "",
    collegeName: data.collegeName || display["단과대"] || null,
    departmentCode: getExt("departmentCode") || raw.deptCd || "",
    departmentName: data.departmentName || display["학과"] || null,
    majorCode: getExt("majorCode") || raw.hgMjCd || "",
    majorName: getExt("majorName") || data.departmentName || null,
    advisorProfessorName: data.advisorProfessorName || display["지도교수"] || "",

    entranceDate: getExt("entranceDate") || raw.entrDt || display["입학일"] || "",
    entranceClassificationCode: raw.entrClsfGbn || "",
    entranceClassificationName: getExt("entranceClassification") || display["입학 구분"] || "",
    entranceTypeCode: raw.entrGbn || "",
    entranceTypeName: getExt("entranceType") || display["입학 전형"] || "",
    latestEnrollmentChangeCode: raw.flSchregModGbn || "",
    latestEnrollmentChangeName: getExt("latestEnrollmentChange") || display["최근 학적 변동"] || "",
    latestEnrollmentChangeDate: getExt("latestEnrollmentChangeDate") || raw.flSchregModDt || display["학적 변동일"] || "",

    semesterSequenceCode: raw.hySeqGbn || "",
    semesterSequenceName: display["학기"] || "",
    completedSemesterCode: getExt("completedSemesterCode") || raw.cnpassHySeqGbn || "",
    completedSemesterName: getExt("completedSemesterName") || raw.cptnTmNm || display["이수 학기명"] || "",
    completedSemesterCount: getExt("completedSemesterCount")
      ? getExt("completedSemesterCount").replace("학기", "").trim()
      : (raw.mrksCptnTmCnt || ""),
    acquiredCredits: String(data.acquiredCredits || raw.acqHp || "0").trim(),
    gradeAverage: String(data.gradeAverage || raw.mrksAvg || "0.0").trim(),

    militaryStatusCode: raw.milFinishGbn || "",
    militaryStatusName: getExt("militaryStatusName") || display["병역 상태"] || null,
    readmissionYn: raw.readmiYn === "1" ? "1" : "0",
    earlyGraduationYn: raw.earlyGrdtYn === "1" ? "1" : "0",
    graduationExpectedYn: raw.grdtExpcYn === "1" ? "1" : "0",
    bcrmstConnectionYn: raw.bcrmstConnYn === "1" ? "1" : "0",
    capacityIoCode: raw.capaIoGbn || "",
    capacityIoName: getExt("capacityIoName") || display["정원 내외 구분"] || "",
    skillStandardCode: raw.skilStdGbn || "",
    skillStandardName: getExt("skillStandardName") || display["특기 기준"] || "",
  };
}

// 내 기본 학적 정보 가져오기 (레거시 서버 API fallback)
export const getMyBasicInfo = async ({
  portalId,
  portalPassword,
}: {
  portalId: string;
  portalPassword: string;
}) => {
  const response = await tokenInstance.post<StudentInfoResponse>(
    `/api/portal/basic-info`,
    { portalId, portalPassword },
  );
  return response.data;
};

