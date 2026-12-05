export interface Topic {
  id: string;
  grade: '10' | '11' | '12' | 'custom';
  title: string;
  vietnameseTitle: string;
  unit: string;
  textbook: 'Global Success' | 'Friends Global' | 'Bright' | 'Tất cả bộ sách';
  prepTimeMinutes: number;
  speakingTimeRange: string;
  cues: string[];
  keyVocabSuggestions: { word: string; meaningVi: string; phonetics?: string }[];
  contextVi: string;
}

export interface StudentInfo {
  name: string;
  studentCode?: string;
  className: string;
  grade?: '10' | '11' | '12';
  school: string;
  teacherName?: string;
  email?: string;
}

export interface UserProfile {
  uid: string;
  role: 'student' | 'teacher';
  fullName: string;
  studentCode: string;
  className: string;
  grade: '10' | '11' | '12';
  school: string;
  teacherName: string;
  email: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RosterStudent {
  id: string;
  fullName: string;
  studentCode: string;
  className: string;
  grade: '10' | '11' | '12';
  school: string;
  notes: string;
  createdByUid: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface EncodedMp3Data {
  blob: Blob;
  base64: string;
  mimeType: 'audio/mpeg';
  sizeBytes: number;
  durationSec: number;
}

export interface RubricCriterion {
  score: number;
  maxScore: number;
  feedbackEn?: string;
  feedbackVi: string;
  strengths?: string[];
  weaknesses?: string[];
}

export interface RubricBreakdown {
  pronunciation: RubricCriterion;
  grammar: RubricCriterion;
  vocabulary: RubricCriterion;
  coherence: RubricCriterion;
}

export interface MistakeItem {
  studentSaid: string;
  betterWay: string;
  category?: string;
  explanationVi: string;
}

export interface HighlightedVocab {
  phrase: string;
  meaningVi: string;
  usageTip?: string;
}

export interface SampleResponse {
  targetBand: string;
  script: string;
  highlightedVocab?: HighlightedVocab[];
}

export interface AnnotatedToken {
  text: string;
  type: 'normal' | 'error_grammar' | 'error_pronunciation' | 'good_vocab';
  note?: string;
}

export interface PresentationDelivery {
  eyeContact?: string;
  bodyLanguage?: string;
  pacingAndConfidence?: string;
  recommendationVi?: string;
}

export interface GradeResult {
  id?: string;
  timestamp?: string;
  studentUid?: string;
  topicId?: string;
  topicTitle: string;
  topicGrade: string;
  studentInfo?: StudentInfo;
  mediaType: 'audio' | 'video' | 'drive';
  driveUrl?: string;
  videoFileName?: string;
  hasAudio?: boolean;
  audioMimeType?: string;
  audioSizeBytes?: number;
  audioDurationSec?: number;
  audioChunkCount?: number;
  localAudioUrl?: string;
  status?: 'graded' | 'reviewed';
  teacherNote?: string;
  savedToCloud?: boolean;
  overallScore: number;
  cefrLevel: string;
  executiveSummary: {
    english: string;
    vietnamese: string;
  };
  rubricBreakdown: RubricBreakdown;
  presentationDelivery?: PresentationDelivery;
  transcription: {
    fullText: string;
    annotatedTokens?: AnnotatedToken[];
  };
  mistakes: MistakeItem[];
  sampleHighScoringResponse: SampleResponse;
  gdptNextStepsTips: string[];
}
