export type Role = "student" | "teacher" | "superadmin";

export interface User {
  id: string;
  username: string;
  display_name: string;
  role: Role;
  class_name: string | null;
  active: boolean;
}

export interface MaterialQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export interface Material {
  id: string;
  order: number;
  title: string;
  eyebrow: string;
  summary: string;
  content: string;
  quiz_questions: MaterialQuestion[];
}

export interface Progress {
  completed_material_ids: string[];
  quiz_scores: Record<string, number>;
  best_score: number;
  completed_count: number;
  total_materials: number;
  updated_at: string | null;
}

export interface QuizResult {
  material_id: string;
  score: number;
  correct: number;
  total: number;
  feedback: string;
  progress: Progress;
}

export interface ClassOverview {
  class_name: string;
  student_count: number;
  average_score: number;
  completed_students: number;
}

export interface StudentSummary {
  id: string;
  display_name: string;
  username: string;
  class_name: string | null;
  progress_percent: number;
  best_score: number;
  status: string;
}

export interface TeacherOverview {
  classes: ClassOverview[];
  students: StudentSummary[];
}

export interface ClassRow {
  id: string;
  name: string;
  academic_year: string;
  student_count: number;
  average_progress: number;
}

export interface AdminOverview {
  total_students: number;
  total_teachers: number;
  total_classes: number;
  active_materials: number;
  classes: ClassRow[];
}

export interface ImportRow {
  row: number;
  display_name: string;
  username: string;
  password: string;
  class_name: string | null;
  valid: boolean;
  status: string;
}

export interface ImportPreview {
  role: "student" | "teacher";
  rows: ImportRow[];
  valid_count: number;
  invalid_count: number;
}

export interface ImportCommitResult {
  created: number;
  skipped: number;
}

export interface AdminUser extends User {
  created_at: string | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface MessageResponse {
  message: string;
}