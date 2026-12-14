export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type ProjectDifficulty = 'beginner' | 'easy' | 'intermediate' | 'advanced';
export type ProjectStatus = 'saved' | 'in_progress' | 'completed';
export type LearningMode = 'video' | 'written' | 'steps';
export type PatternSourceType =
  | 'original_loop'
  | 'creator_approved'
  | 'public_domain'
  | 'creative_commons'
  | 'pending_permission';
export type ReviewStatus = 'draft' | 'in_review' | 'verified_published';
export type TutorialReviewStatus = ReviewStatus;
export type YarnWeight =
  | 'lace'
  | 'fingering'
  | 'sport'
  | 'dk'
  | 'worsted'
  | 'aran'
  | 'bulky'
  | 'super_bulky';
export type CounterName = 'rows' | 'stitches' | 'repeats';

export interface UserSettings {
  experience_level?: string;
  learning_style?: string;
  stitch_terms?: 'US' | 'UK';
  units?: 'mm' | 'inches';
  pause_video?: boolean;
  simple_lang?: boolean;
  reminders?: boolean;
  replies?: boolean;
  likes?: boolean;
  high_contrast?: boolean;
  left_handed?: boolean;
  privacy_level?: 'public' | 'followers' | 'private';
  text_size?: 'sm' | 'md' | 'lg';
}

export interface UserYarn {
  id: string;
  user_id: string;
  name: string;
  color: string | null;
  weight: YarnWeight | null;
  yardage: number;
  created_at: string;
  updated_at: string;
}

export interface UserHook {
  id: string;
  user_id: string;
  size: string;
  created_at: string;
}

export interface ProjectCounter {
  id: string;
  user_id: string;
  project_id: string;
  name: CounterName;
  value: number;
  updated_at: string;
}

export interface ProjectPhoto {
  id: string;
  user_id: string;
  project_id: string;
  storage_path: string;
  caption: string | null;
  created_at: string;
  signed_url?: string;
}
