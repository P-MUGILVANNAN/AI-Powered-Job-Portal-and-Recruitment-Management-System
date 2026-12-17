import mongoose, { Document, Schema } from 'mongoose';

export interface IEducation {
  _id?: mongoose.Types.ObjectId;
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate?: Date;
  endDate?: Date;
  isCurrent?: boolean;
  grade?: string;
  description?: string;
}

export interface IWorkExperience {
  _id?: mongoose.Types.ObjectId;
  company: string;
  title: string;
  location?: string;
  employmentType?: string;
  startDate?: Date;
  endDate?: Date;
  isCurrent?: boolean;
  description?: string;
  skillsUsed?: string[];
}

export interface IProject {
  _id?: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  technologies?: string[];
  url?: string;
  startDate?: Date;
  endDate?: Date;
}

export interface ICertification {
  _id?: mongoose.Types.ObjectId;
  name: string;
  issuer?: string;
  issueDate?: Date;
  expiryDate?: Date;
  credentialId?: string;
  credentialUrl?: string;
}

export interface ICandidateProfile extends Document {
  userId: mongoose.Types.ObjectId;
  fullName: string;
  profilePhotoUrl?: string;
  email: string;
  mobileNumber?: string;
  currentLocation?: string;
  headline?: string;
  careerObjective?: string;
  professionalSummary?: string;
  education: IEducation[];
  technicalSkills: string[];
  softSkills: string[];
  workExperience: IWorkExperience[];
  internships: IWorkExperience[];
  projects: IProject[];
  certifications: ICertification[];
  languages: string[];
  portfolioUrl?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  preferredJobRoles: string[];
  preferredJobLocations: string[];
  expectedSalary?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  employmentTypePreference: string[];
  noticePeriod?: string;
  workModePreference: ('remote' | 'hybrid' | 'onsite')[];
  totalExperienceYears: number;
  profileCompletionPercentage: number;
  profileVisibility: 'public' | 'recruiters_only' | 'private';
  activeResumeId?: mongoose.Types.ObjectId;
  consentGiven: boolean;
  consentGivenAt?: Date;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const educationSchema = new Schema<IEducation>({
  institution: { type: String, required: true, trim: true },
  degree: { type: String, required: true, trim: true },
  fieldOfStudy: { type: String, trim: true },
  startDate: Date,
  endDate: Date,
  isCurrent: { type: Boolean, default: false },
  grade: String,
  description: String,
});

const experienceSchema = new Schema<IWorkExperience>({
  company: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  location: String,
  employmentType: String,
  startDate: Date,
  endDate: Date,
  isCurrent: { type: Boolean, default: false },
  description: String,
  skillsUsed: { type: [String], default: [] },
});

const projectSchema = new Schema<IProject>({
  title: { type: String, required: true, trim: true },
  description: String,
  technologies: { type: [String], default: [] },
  url: String,
  startDate: Date,
  endDate: Date,
});

const certificationSchema = new Schema<ICertification>({
  name: { type: String, required: true, trim: true },
  issuer: String,
  issueDate: Date,
  expiryDate: Date,
  credentialId: String,
  credentialUrl: String,
});

const candidateProfileSchema = new Schema<ICandidateProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    fullName: { type: String, required: true, trim: true },
    profilePhotoUrl: String,
    email: { type: String, required: true, lowercase: true, trim: true },
    mobileNumber: String,
    currentLocation: String,
    headline: String,
    careerObjective: String,
    professionalSummary: String,
    education: { type: [educationSchema], default: [] },
    technicalSkills: { type: [String], default: [], index: true },
    softSkills: { type: [String], default: [] },
    workExperience: { type: [experienceSchema], default: [] },
    internships: { type: [experienceSchema], default: [] },
    projects: { type: [projectSchema], default: [] },
    certifications: { type: [certificationSchema], default: [] },
    languages: { type: [String], default: [] },
    portfolioUrl: String,
    linkedinUrl: String,
    githubUrl: String,
    preferredJobRoles: { type: [String], default: [] },
    preferredJobLocations: { type: [String], default: [] },
    expectedSalary: {
      min: Number,
      max: Number,
      currency: { type: String, default: 'USD' },
    },
    employmentTypePreference: { type: [String], default: [] },
    noticePeriod: String,
    workModePreference: {
      type: [String],
      enum: ['remote', 'hybrid', 'onsite'],
      default: [],
    },
    totalExperienceYears: { type: Number, default: 0, min: 0 },
    profileCompletionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    profileVisibility: {
      type: String,
      enum: ['public', 'recruiters_only', 'private'],
      default: 'recruiters_only',
    },
    activeResumeId: { type: Schema.Types.ObjectId, ref: 'Resume' },
    consentGiven: { type: Boolean, default: true },
    consentGivenAt: { type: Date, default: Date.now },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true }
);

export function getMissingProfileItems(profile: Partial<ICandidateProfile>): Array<{ label: string; section: string }> {
  const missing: Array<{ label: string; section: string }> = [];
  if (!profile.mobileNumber?.trim()) missing.push({ label: 'Mobile Number', section: 'Personal Info' });
  if (!profile.currentLocation?.trim()) missing.push({ label: 'Current Location', section: 'Personal Info' });
  if (!profile.headline?.trim()) missing.push({ label: 'Professional Headline', section: 'Personal Info' });
  if (!profile.professionalSummary?.trim() && !profile.careerObjective?.trim()) {
    missing.push({ label: 'Professional Summary or Career Objective', section: 'Personal Info' });
  }
  if (!profile.education || profile.education.length === 0) missing.push({ label: 'Educational Qualifications', section: 'Education' });
  if (!profile.technicalSkills || profile.technicalSkills.length === 0) missing.push({ label: 'Technical Skills', section: 'Skills' });
  if (
    (!profile.workExperience || profile.workExperience.length === 0) &&
    (!profile.internships || profile.internships.length === 0) &&
    (!profile.projects || profile.projects.length === 0)
  ) {
    missing.push({ label: 'Work Experience, Internship, or Project', section: 'Experience / Projects' });
  }
  if (!profile.preferredJobRoles || profile.preferredJobRoles.length === 0) missing.push({ label: 'Preferred Job Roles', section: 'Preferences' });
  if (!profile.preferredJobLocations || profile.preferredJobLocations.length === 0) missing.push({ label: 'Preferred Job Locations', section: 'Preferences' });
  if (!profile.expectedSalary || (!profile.expectedSalary.min && !profile.expectedSalary.max)) {
    missing.push({ label: 'Expected Salary', section: 'Preferences' });
  }
  if (!profile.linkedinUrl?.trim() && !profile.githubUrl?.trim() && !profile.portfolioUrl?.trim()) {
    missing.push({ label: 'LinkedIn, GitHub, or Portfolio URL', section: 'Links' });
  }
  return missing;
}

export function calculateProfileCompletion(profile: Partial<ICandidateProfile>): number {
  const checks: boolean[] = [
    Boolean(profile.fullName?.trim()),
    Boolean(profile.email?.trim()),
    Boolean(profile.mobileNumber?.trim()),
    Boolean(profile.currentLocation?.trim()),
    Boolean(profile.headline?.trim()),
    Boolean(profile.professionalSummary?.trim() || profile.careerObjective?.trim()),
    Boolean(profile.education && profile.education.length > 0),
    Boolean(profile.technicalSkills && profile.technicalSkills.length > 0),
    Boolean(
      (profile.workExperience && profile.workExperience.length > 0) ||
        (profile.internships && profile.internships.length > 0) ||
        (profile.projects && profile.projects.length > 0)
    ),
    Boolean(profile.projects && profile.projects.length > 0),
    Boolean(profile.preferredJobRoles && profile.preferredJobRoles.length > 0),
    Boolean(profile.preferredJobLocations && profile.preferredJobLocations.length > 0),
    Boolean(profile.expectedSalary && (profile.expectedSalary.min || profile.expectedSalary.max)),
    Boolean(profile.linkedinUrl?.trim() || profile.githubUrl?.trim() || profile.portfolioUrl?.trim()),
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

candidateProfileSchema.pre('save', function (next) {
  this.profileCompletionPercentage = calculateProfileCompletion(this);
  next();
});

export const CandidateProfile = mongoose.model<ICandidateProfile>(
  'CandidateProfile',
  candidateProfileSchema
);
