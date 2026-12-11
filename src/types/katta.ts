export type ModuleId =
  | 'dashboard'
  | 'compiler'
  | 'ml-lab'
  | 'deep-learning'
  | 'web-studio'
  | 'api-toolkit'
  | 'database-tools'
  | 'devops'
  | 'ai-toolkit'
  | 'data-science'
  | 'learning-hub'
  | 'projects'
  | 'settings';

export interface NavItem {
  id: ModuleId;
  label: string;
  shortLabel: string;
  description: string;
  category: 'core' | 'ai-ml' | 'web-data' | 'workspace';
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  plan: 'free' | 'pro' | 'team';
}

export interface LanguageSpec {
  id: string;
  name: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  monacoId: string;
  extension: string;
  starterCode: string;
  localSupported: boolean;
}

export interface CompilerTestCase {
  id: string;
  name: string;
  stdin: string;
  expectedStdout: string;
}

export interface ExecutionResponse {
  id?: string;
  stdout: string;
  stderr: string;
  exitCode: number;
  runtimeMs: number;
  memoryKb: number;
  provider: 'local-sandbox' | 'judge0' | 'unavailable';
  requiresExternalIntegration?: boolean;
}

export interface ProjectRecord {
  id: string;
  name: string;
  description: string;
  type: string;
  files: Record<string, string>;
  docs_markdown: string;
  github_repo: string;
  progress: number;
  created_at: string;
  updated_at: string;
}

export interface RoadmapModule {
  id: string;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  summary: string;
  concepts: string[];
  exercisePrompt: string;
  starterLanguage: string;
  starterCode: string;
  testCases: Array<{ stdin: string; expected: string }>;
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
  };
}

export interface LearningRoadmap {
  id: string;
  title: string;
  category: string;
  description: string;
  modules: RoadmapModule[];
}

export interface SystemCapabilities {
  status: string;
  compilers: Record<string, { available: boolean; provider: string }>;
  aiConfigured: boolean;
  judge0Configured: boolean;
  gpuAvailable: boolean;
  computeMode: string;
}
