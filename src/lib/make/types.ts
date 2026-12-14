export type MakeDifficulty = 'beginner' | 'easy' | 'intermediate' | 'advanced';

export interface MakeImageAnalysis {
  suitableForCrochet: boolean;
  unsuitableReason?: string;
  objectIdentified: string;
  craftType: 'crocheted' | 'knitted' | 'other_textile' | 'non_textile' | 'unclear';
  shapeAndConstruction: string;
  visibleStitchPatterns: string[];
  likelyYarnTypeAndTexture: string;
  approximateColors: string[];
  possibleTechniques: string[];
  constructionComponents: string[];
  difficulty: MakeDifficulty;
  approximateDimensions: string;
  clearlyVisible: string[];
  reasonableEstimates: string[];
  cannotBeDetermined: string[];
}

export interface MakePatternStep {
  stepNumber: number;
  label: string;
  instruction: string;
  stitchCount: string;
}

export interface MakeGeneratedProject {
  overview: {
    name: string;
    description: string;
    difficulty: MakeDifficulty;
    estimatedTime: string;
    estimatedMinutes: number;
    approximateDimensions: string;
  };
  materials: {
    yarnType: string;
    yarnWeight: string;
    estimatedQuantity: string;
    requiredColors: string[];
    hookSize: string;
    additionalTools: string[];
  };
  stitchesAndTechniques: {
    requiredStitches: string[];
    abbreviations: Array<{ abbr: string; meaning: string }>;
    unfamiliarExplanations: Array<{ technique: string; explanation: string }>;
    terminology: 'US' | 'UK';
    terminologyNote: string;
  };
  pattern: {
    assumptions: string[];
    preparation: string[];
    roundsOrRows: MakePatternStep[];
    assembly: string[];
    finishing: string[];
  };
}

export interface MakeProposalRecord {
  id: string;
  user_id: string;
  slug: string;
  status: 'generated' | 'saved' | 'unsuitable' | 'failed';
  image_storage_mode: 'firebase_storage' | 'firestore_private' | 'firestore_original' | 'none';
  image_storage_path: string | null;
  image_data_url: string | null;
  image_file?: { id: string; size: number } | null;
  selected_option: string;
  user_details: string;
  analysis: MakeImageAnalysis;
  project: MakeGeneratedProject | null;
  saved_to_library: boolean;
  created_at: string;
  updated_at: string;
}

export interface StashComparisonResult {
  owned: string[];
  missing: string[];
  substitutions: string[];
  summary: string;
}
