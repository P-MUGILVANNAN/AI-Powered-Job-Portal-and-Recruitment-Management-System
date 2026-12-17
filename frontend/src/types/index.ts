export type UserRole = 'job_seeker' | 'employer' | 'super_admin';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  isEmailVerified?: boolean;
  company?: {
    id: string;
    name: string;
    verificationStatus: string;
  };
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  pagination?: PaginationMeta;
  errorCode?: string;
}

export interface Company {
  _id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  description: string;
  industry: string;
  companySize: string;
  foundedYear?: number;
  website?: string;
  headquarters: string;
  branchLocations?: string[];
  contactEmail?: string;
  culture?: string;
  benefits?: string[];
  verificationStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  openJobsCount?: number;
}

export interface JobCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  isTrending?: boolean;
  openJobsCount?: number;
}

export interface Job {
  _id: string;
  title: string;
  slug: string;
  department?: string;
  categoryId: JobCategory | string;
  companyId: Company;
  description: string;
  responsibilities: string[];
  requiredSkills: string[];
  preferredSkills: string[];
  educationalQualifications: string[];
  minExperienceYears: number;
  maxExperienceYears: number;
  experienceLevel: string;
  minSalary?: number;
  maxSalary?: number;
  salaryCurrency: string;
  location: string;
  employmentType: string;
  workMode: string;
  numberOfVacancies: number;
  benefits: string[];
  applicationDeadline: string;
  screeningQuestions?: Array<{ _id: string; question: string; type: string; isRequired: boolean }>;
  status: string;
  isFeatured?: boolean;
  viewsCount: number;
  applicationsCount: number;
  isSaved?: boolean;
  aiMatchPercentage?: number | null;
  createdAt: string;
}
