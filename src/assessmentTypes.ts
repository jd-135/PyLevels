export interface AssessmentCase {
 stdin: string;
 stdout: string;
}

export interface AssessmentQuestion {
 id: string;
 title: string;
 statement: string;
 input_format: string;
 output_format: string;
 constraints: string;
 difficulty: string;
 topic: string;
 position: number;
 code: string;
 cases: AssessmentCase[];
}

export interface AssessmentAttempt {
 id: string;
 level_id: number;
 status: string;
 started_at: string;
 score: number | null;
 feedback: string | null;
}

export interface AssessmentView {
 attempt: AssessmentAttempt;
 questions: AssessmentQuestion[];
}

export interface AssessmentProps {
 id: string;
 go: (path: string) => void;
 notify: (message: string) => void;
 refresh: () => Promise<void>;
 completed: (points: number) => Promise<void>;
}
