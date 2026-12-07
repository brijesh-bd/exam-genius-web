export interface User {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  targetExamId: string;
  role: string;
  permissions: string[];
  isAdmin: boolean;
  isSuperAdmin: boolean;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Exam {
  id: string;
  name: string;
  categoryId: string;
}

export interface ExamCategory {
  id: string;
  name: string;
  exams: Exam[];
}

export interface RegisterRequest {
  name: string;
  mobile: string;
  email?: string | null;
  password: string;
  targetExamId: string;
}

/** Error body the backend sends: `{ error, code?, details? }`. */
export interface ApiErrorBody {
  error?: string;
  code?: string;
}
