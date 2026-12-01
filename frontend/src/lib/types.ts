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
  level: string;
}

export interface TeacherQuestion extends MaterialQuestion {
  correct_index: number;
}

export interface TeacherQuestionInput {
  id?: string | null;
  prompt: string;
  options: string[];
  correct_index: number;
  level: string;
}

export interface TeacherMaterial {
  id: string;
  order: number;
  title: string;
  eyebrow: string;
  summary: string;
  content: string;
  quiz_questions: TeacherQuestion[];
}

export interface MaterialSaveInput {
  title: string;
  summary: string;
  content: string;
  quiz_questions: TeacherQuestionInput[];
}

export interface AiQuestionsResponse {
  questions: TeacherQuestionInput[];
}

export interface QuizAttempt {
  id: string;
  material_id: string;
  material_title: string;
  score: number;
  created_at: string;
}

export interface TeacherClassCard {
  name: string;
  student_count: number;
  quiz_attempts: number;
  average_score: number | null;
  average_progress: number;
}

export interface ClassStudentRow {
  id: string;
  display_name: string;
  username: string;
  progress_percent: number;
  quiz_attempts: number;
  best_score: number | null;
  status: string;
}

export interface ClassDetail {
  card: TeacherClassCard;
  students: ClassStudentRow[];
}

export interface Activity {
  id: string;
  display_name: string;
  class_name: string | null;
  text: string;
  created_at: string;
}

export interface RecapMaterial {
  id: string;
  order: number;
  title: string;
}

export interface RecapRow {
  id: string;
  display_name: string;
  class_name: string | null;
  scores: Record<string, number>;
  average: number | null;
  final_score: number | null;
}

export interface RecapAttempt {
  id: string;
  display_name: string;
  class_name: string | null;
  material_title: string;
  score: number;
  created_at: string;
}

export interface Recap {
  materials: RecapMaterial[];
  rows: RecapRow[];
  attempts: RecapAttempt[];
  final: RecapMaterial | null;
}

export interface Material {
  id: string;
  order: number;
  title: string;
  eyebrow: string;
  summary: string;
  content: string;
  quiz_questions: MaterialQuestion[];
  is_final: boolean;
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

export interface PdfTextResponse {
  title: string;
  content: string;
  pages: number;
  truncated: boolean;
}
