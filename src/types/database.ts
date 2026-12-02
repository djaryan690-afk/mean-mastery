export type UserRole = 'student' | 'teacher' | 'admin';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type DifficultyLevel = 1 | 2 | 3;

export type PerformanceCategory =
  | 'Outstanding'
  | 'Excellent'
  | 'Good'
  | 'Average'
  | 'Needs Improvement';

export type SyncStatus = 'pending' | 'processing' | 'synced' | 'failed';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  roll_number: string | null;
  class_semester: string | null;
  role: UserRole;
  must_change_password: boolean;
  is_active: boolean;
  overview_completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface QuizSettings {
  id: string;
  title: string;
  duration_minutes: number;
  passing_percentage: number;
  warning_limit: number;
  auto_submit_on_warning_limit: boolean;
  allow_multiple_attempts: boolean;
  max_attempts_per_student: number;
  is_quiz_active: boolean;
  teacher_invite_code?: string;
  google_spreadsheet_id: string | null;
  google_sheet_name: string;
  google_apps_script_url?: string | null;
  updated_at: string;
}

export interface QuestionBankItem {
  id: string;
  difficulty_level: DifficultyLevel;
  topic: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: OptionKey;
  explanation: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface QuizOption {
  key: OptionKey;
  text: string;
}

export interface SanitizedAttemptQuestion {
  id: string;
  question_order: number;
  difficulty_level: DifficultyLevel;
  topic: string;
  question_text_snapshot: string;
  options_snapshot: QuizOption[];
  selected_option_key: OptionKey | null;
  answered_at: string | null;
}

export interface QuizAttempt {
  id: string;
  student_id: string;
  attempt_number: number;
  status: 'in_progress' | 'submitted' | 'timed_out' | 'auto_submitted';
  started_at: string;
  expires_at: string;
  submitted_at: string | null;
  duration_seconds: number | null;
  warning_count: number;
  warning_limit: number;
}

export interface QuizResult {
  id: string;
  attempt_id: string;
  student_id: string;
  student_name: string;
  roll_number: string;
  class_semester: string;
  attempt_date: string;
  started_at: string;
  submitted_at: string;
  level_1_marks: number;
  level_2_marks: number;
  level_3_marks: number;
  total_score: number;
  percentage: number;
  correct_answers: number;
  incorrect_answers: number;
  unanswered_questions: number;
  time_taken_seconds: number;
  suspicious_activity_count: number;
  performance_category: PerformanceCategory;
  result_status: 'Pass' | 'Needs Improvement';
  feedback: string;
  google_sheets_sync_status: 'pending' | 'synced' | 'failed';
  created_at: string;
}

export interface ReviewQuestion {
  id: string;
  question_order: number;
  difficulty_level: DifficultyLevel;
  topic: string;
  question_text: string;
  options: QuizOption[];
  selected_option_key: OptionKey | null;
  correct_option_key: OptionKey;
  is_correct: boolean;
  explanation: string;
}

export interface AttemptReview {
  attempt: QuizAttempt;
  result: QuizResult;
  questions: ReviewQuestion[];
}

export interface ActivityEvent {
  id: string;
  attempt_id: string;
  student_id: string;
  event_type:
    | 'tab_switch'
    | 'window_blur'
    | 'copy_attempt'
    | 'paste_attempt'
    | 'context_menu'
    | 'shortcut_blocked'
    | 'fullscreen_exit';
  details: string | null;
  occurred_at: string;
}

export interface SheetSyncJob {
  id: string;
  result_id: string;
  attempt_id: string;
  status: SyncStatus;
  retry_count: number;
  max_retries: number;
  next_retry_at: string | null;
  last_error: string | null;
  spreadsheet_id: string | null;
  sheet_row_number: number | null;
  synced_at: string | null;
  created_at: string;
  updated_at: string;
}
