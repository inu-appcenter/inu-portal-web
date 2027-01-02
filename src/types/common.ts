export interface ApiResponse<T = unknown> {
  result: ((prevState: string[]) => string[]) | string[];
  data: T;
  msg: string;
}

export interface Pagination<T = unknown> {
  pages: number;
  total: number;
  contents: T;
}

export interface PageResponse<T = unknown> {
  totalPages: number;
  totalElements: number;
  size: number;
  content: T[];
  number: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}
