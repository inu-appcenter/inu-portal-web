/**
 * Axios/서버 응답 에러(unknown)에서 안전하게 메시지와 HTTP 상태 코드를 추출한다.
 */
interface ApiErrorLike {
  isAxiosError?: unknown;
  message?: unknown;
  response?: {
    status?: unknown;
    data?: {
      msg?: unknown;
      message?: unknown;
      error?: unknown;
      code?: unknown;
    };
  };
}

export function getApiErrorStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const status = (error as ApiErrorLike).response?.status;
  return typeof status === "number" ? status : undefined;
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const code = (error as ApiErrorLike).response?.data?.code;
  return typeof code === "string" && code.length > 0 ? code : undefined;
}

export function getApiErrorMessage(error: unknown, fallback = "요청 처리에 실패했어요."): string {
  if (typeof error === "string" && error.trim().length > 0) {
    return error;
  }
  if (typeof error === "object" && error !== null) {
    const err = error as ApiErrorLike;
    const dataMsg = err.response?.data?.msg ?? err.response?.data?.message ?? err.response?.data?.error;
    if (typeof dataMsg === "string" && dataMsg.trim().length > 0) {
      return dataMsg;
    }
    const isAxios = Boolean(err.isAxiosError) || err.response !== undefined;
    if (!isAxios && typeof err.message === "string" && err.message.trim().length > 0) {
      return err.message;
    }
  }
  return fallback;
}
