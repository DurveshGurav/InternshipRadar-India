import type {
  Listing, Filters, AlertRule, TrackedItem, SavedSearch, EducationLevel,
  DepartmentId, MatchProfile, Stage,
} from '../lib/engine';
import type { UserProfile, SkillEntry } from '../lib/profile';
import type { Lang } from '../lib/i18n';
import type { Page } from '../lib/routing';
import type { Scored, CardExtras } from './ListingCard';
import type { UiSettings, TriageState } from '../lib/v9';

/** Everything pages need from App state (App owns data + persistence). */
export interface Ctx {
  lang: Lang;
  go: (page: Page, param?: string | null) => void;
  listings: Listing[];
  results: Scored[];
  filters: Filters;
  setFilters: (f: Filters) => void;
  stats: ReturnType<typeof import('../lib/engine').computeStats>;
  deptCounts: ReturnType<typeof import('../lib/engine').departmentCounts>;
  companies: { company: string; count: number; direct: boolean }[];
  cities: { city: string; count: number }[];
  soon: Listing[];
  sinceVisit: Listing[];
  gaps: { skill: string; count: number; share: number }[];
  tracked: TrackedItem[];
  setTracked: (fn: (t: TrackedItem[]) => TrackedItem[]) => void;
  trackedIds: Set<string>;
  byId: Map<string, Listing>;
  alerts: AlertRule[];
  setAlerts: (fn: (a: AlertRule[]) => AlertRule[]) => void;
  savedSearches: SavedSearch[];
  setSavedSearches: (fn: (s: SavedSearch[]) => SavedSearch[]) => void;
  checklists: Record<string, boolean[]>;
  setChecklists: (fn: (c: Record<string, boolean[]>) => Record<string, boolean[]>) => void;
  compareIds: string[];
  skills: string[];
  setSkills: (names: string[] | ((cur: string[]) => string[])) => void;
  skillEntries: SkillEntry[];
  setSkillEntries: (s: SkillEntry[]) => void;
  userProfile: UserProfile;
  applyProfile: (p: UserProfile) => void;
  studentLevel: EducationLevel;
  setStudentLevel: (l: EducationLevel) => void;
  myDepartments: DepartmentId[];
  toggleDepartment: (id: DepartmentId) => void;
  profile: MatchProfile;
  checking: boolean;
  loadError: boolean;
  liveInfo: string;
  fmtChecked: string | null;
  loadLive: (force?: boolean) => void;
  showToast: (m: string) => void;
  setDetail: (l: Listing | null) => void;
  toggleSave: (l: Listing) => void;
  toggleCompare: (l: Listing) => void;
  shareListing: (l: Listing) => void;
  exportCsv: () => void;
  moveStage: (listingId: string, stage: Stage) => void;
  followed: string[];
  toggleFollow: (company: string) => void;
  prevVisit: number | null;
  theme: 'light' | 'dark';
  setTheme: (t: 'light' | 'dark') => void;
  accent: string;
  setAccent: (c: string) => void;
  fontSize: number;
  setFontSize: (n: number) => void;
  installPrompt: (() => void) | null;
  // v9
  ui: UiSettings;
  setUi: (u: UiSettings) => void;
  openCustomize: () => void;
  triage: TriageState;
  triageHide: (id: string) => void;
  triageSnooze: (id: string) => void;
  triageRestore: (id: string) => void;
  markApplied: (l: Listing) => void;
  addSkill: (name: string) => void;
  exportBackup: () => void;
  importBackup: (file: File) => void;
  cardExtras: (l: Listing) => CardExtras;
}
export const ACCENTS = ['#1668b4', '#0e7c86', '#1d4e89', '#5b4a8a', '#8a3b3b'];
