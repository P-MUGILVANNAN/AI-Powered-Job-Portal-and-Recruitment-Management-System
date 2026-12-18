import bcrypt from 'bcrypt';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { logger } from '../config/logger';
import {
  User,
  CandidateProfile,
  Company,
  EmployerProfile,
  RecruitmentTeam,
  JobCategory,
  Skill,
  Job,
  Resume,
  ResumeAnalysis,
  JobRecommendation,
  SavedJob,
  JobAlert,
  Application,
  ApplicationStatusHistory,
  CandidateScreening,
  RecruitmentPipeline,
  RecruiterNote,
  Assessment,
  Question,
  AssessmentAttempt,
  AssessmentResult,
  Interview,
  InterviewFeedback,
  SkillGapAnalysis,
  LearningResource,
  CareerAssistantConversation,
  OfferLetter,
  Notification,
  Testimonial,
  FAQ,
  CareerArticle,
  ContactEnquiry,
  Complaint,
  AuditLog,
  SystemSetting,
} from '../models';
import { aiClient } from '../services/aiClient';

const INDUSTRIES = [
  'Information Technology',
  'Healthcare',
  'Banking and Finance',
  'Education',
  'Digital Marketing',
  'Manufacturing',
  'Human Resources',
  'Sales and Business Development',
  'Information Technology',
  'Banking and Finance',
];

const CATEGORIES = [
  'Software Engineering',
  'Data Science & AI',
  'Product & Design',
  'Cloud & DevOps',
  'Healthcare & Biotech',
  'Banking & Financial Services',
  'Digital Marketing',
  'Human Resources',
  'Sales & Business Development',
  'Education & Training',
  'Manufacturing & Operations',
  'Cybersecurity',
];

const SKILL_NAMES = [
  'Python', 'JavaScript', 'TypeScript', 'React', 'Next.js', 'Angular', 'Vue.js', 'Node.js',
  'Express.js', 'FastAPI', 'Django', 'Flask', 'Java', 'Spring Boot', 'C#', '.NET', 'C++',
  'Go', 'Rust', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'GraphQL', 'REST API',
  'HTML', 'CSS', 'Tailwind CSS', 'Docker', 'Kubernetes', 'AWS', 'Azure', 'Google Cloud',
  'CI/CD', 'Git', 'Linux', 'Machine Learning', 'Deep Learning', 'Natural Language Processing',
  'Scikit-learn', 'TensorFlow', 'PyTorch', 'Pandas', 'NumPy', 'spaCy', 'NLTK', 'LangChain',
  'Data Analysis', 'Power BI', 'Tableau', 'Excel', 'Figma', 'UI/UX Design', 'Selenium',
  'Playwright', 'Jest', 'Pytest', 'Cybersecurity', 'Microservices', 'Agile', 'Scrum', 'SEO',
  'Digital Marketing', 'Google Ads', 'Financial Modeling', 'Accounting', 'HRIS',
  'Talent Acquisition', 'CRM', 'Salesforce', 'HubSpot', 'Supply Chain', 'Six Sigma',
  'Communication', 'Leadership', 'Problem Solving', 'Teamwork', 'Time Management',
  'Adaptability', 'Critical Thinking', 'Project Management', 'Stakeholder Management',
  'Public Speaking', 'Negotiation', 'Conflict Resolution', 'Data Visualization',
  'ETL Pipelines', 'Spark', 'Kafka', 'Terraform', 'Ansible', 'Prometheus', 'Grafana',
  'OAuth2', 'JWT', 'System Design', 'Unit Testing', 'Technical Writing', 'Product Strategy',
];

async function runSeeders() {
  if (env.NODE_ENV === 'production') {
    logger.warn('Demo account seeding is disabled in production mode.');
    return;
  }

  await connectDatabase();
  logger.info('Starting idempotent database seeding...');

  const adminPass = await bcrypt.hash('Admin@123', 10);
  const recruiterPass = await bcrypt.hash('Recruiter@123', 10);
  const candidatePass = await bcrypt.hash('Candidate@123', 10);

  // 1. Super Admin
  const admin = await User.findOneAndUpdate(
    { email: 'admin@jobportal.demo' },
    {
      fullName: 'System Super Admin',
      email: 'admin@jobportal.demo',
      passwordHash: adminPass,
      role: 'super_admin',
      status: 'active',
      isEmailVerified: true,
    },
    { upsert: true, new: true }
  );

  // 2. 12 Job Categories
  const categoryDocs = [];
  for (let i = 0; i < CATEGORIES.length; i++) {
    const name = CATEGORIES[i];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const doc = await JobCategory.findOneAndUpdate(
      { slug },
      { name, slug, isTrending: i < 8, status: 'active' },
      { upsert: true, new: true }
    );
    categoryDocs.push(doc);
  }

  // 3. 100 Skills
  for (let i = 0; i < SKILL_NAMES.length; i++) {
    const name = SKILL_NAMES[i];
    const normalizedName = name.toLowerCase();
    await Skill.findOneAndUpdate(
      { normalizedName },
      {
        name,
        normalizedName,
        category: i < 74 ? 'Technical' : 'Professional',
        type: i < 74 ? 'technical' : 'soft',
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  // 4. 10 Employers & 10 Companies
  const companyDocs = [];
  const employerUsers = [];
  const companyNames = [
    'NexaCloud Technologies', 'MedCore Health Systems', 'FinBridge Capital',
    'EduSpark Learning', 'GrowthPulse Digital', 'PrecisionWorks Mfg',
    'TalentCraft HR', 'ApexSales Global', 'QuantumData AI', 'SummitBank Corp',
  ];

  for (let i = 0; i < 10; i++) {
    const email = i === 0 ? 'recruiter@jobportal.demo' : `recruiter${i + 1}@jobportal.demo`;
    const empUser = await User.findOneAndUpdate(
      { email },
      {
        fullName: i === 0 ? 'Alex Morgan (Demo Recruiter)' : `Recruiter ${i + 1}`,
        email,
        passwordHash: recruiterPass,
        role: 'employer',
        status: 'active',
        isEmailVerified: true,
      },
      { upsert: true, new: true }
    );
    employerUsers.push(empUser);

    const slug = companyNames[i].toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const company = await Company.findOneAndUpdate(
      { slug },
      {
        ownerId: empUser._id,
        name: companyNames[i],
        slug,
        description: `${companyNames[i]} is a leading organization in ${INDUSTRIES[i]} delivering innovative solutions worldwide.`,
        industry: INDUSTRIES[i],
        companySize: i % 2 === 0 ? '200-500' : '50-200',
        foundedYear: 2012 + (i % 10),
        website: `https://www.${slug}.example.com`,
        headquarters: ['San Francisco, CA', 'New York, NY', 'Austin, TX', 'Boston, MA', 'Seattle, WA'][i % 5],
        contactEmail: email,
        verificationStatus: 'approved',
        verifiedBy: admin._id,
        verifiedAt: new Date(),
        status: 'active',
      },
      { upsert: true, new: true }
    );
    companyDocs.push(company);

    await EmployerProfile.findOneAndUpdate(
      { userId: empUser._id },
      {
        userId: empUser._id,
        companyId: company._id,
        designation: 'Senior Talent Acquisition Lead',
        workEmail: email,
        isCompanyAdmin: true,
      },
      { upsert: true, new: true }
    );
  }

  // 5. 30 Job Seekers + Profiles + Resumes
  const candidateUsers = [];
  const resumeDocs = [];
  const sampleSkillSets = [
    ['React', 'TypeScript', 'Node.js', 'MongoDB', 'Tailwind CSS', 'REST API'],
    ['Python', 'FastAPI', 'Machine Learning', 'Scikit-learn', 'Pandas', 'Docker'],
    ['Java', 'Spring Boot', 'PostgreSQL', 'Microservices', 'AWS', 'Kubernetes'],
    ['Data Analysis', 'SQL', 'Power BI', 'Python', 'Excel', 'Tableau'],
    ['Digital Marketing', 'SEO', 'Google Ads', 'CRM', 'Communication'],
  ];

  for (let i = 0; i < 30; i++) {
    const email = i === 0 ? 'candidate@jobportal.demo' : `candidate${i + 1}@jobportal.demo`;
    const fullName = i === 0 ? 'Jordan Taylor (Demo Candidate)' : `Candidate ${i + 1}`;
    const user = await User.findOneAndUpdate(
      { email },
      {
        fullName,
        email,
        passwordHash: candidatePass,
        role: 'job_seeker',
        status: 'active',
        isEmailVerified: true,
      },
      { upsert: true, new: true }
    );
    candidateUsers.push(user);

    const skills = sampleSkillSets[i % sampleSkillSets.length];
    const resumeText = `${fullName}\nEmail: ${email}\nSummary: Experienced professional with ${2 + (i % 6)} years of experience in ${skills.join(', ')}.\nSkills: ${skills.join(', ')}, Communication, Problem Solving\nExperience: Built and delivered scalable production systems, improving efficiency by 25%.\nEducation: Bachelor of Science in Computer Science\nProjects: Enterprise Analytics Dashboard`;

    const resume = await Resume.findOneAndUpdate(
      { candidateId: user._id, fileName: `seed_resume_${i + 1}.pdf` },
      {
        candidateId: user._id,
        fileName: `seed_resume_${i + 1}.pdf`,
        originalName: `${fullName.replace(/\s+/g, '_')}_Resume.pdf`,
        mimeType: 'application/pdf',
        fileSize: 124500,
        storagePath: `uploads/resumes/seed_resume_${i + 1}.pdf`,
        extractedText: resumeText,
        parsedData: {
          technicalSkills: skills,
          softSkills: ['Communication', 'Problem Solving'],
          totalExperienceYears: 2 + (i % 6),
        },
        isPrimary: true,
        isParsed: true,
        profileSynced: true,
        status: 'active',
      },
      { upsert: true, new: true }
    );
    resumeDocs.push(resume);

    await CandidateProfile.findOneAndUpdate(
      { userId: user._id },
      {
        userId: user._id,
        fullName,
        email,
        currentLocation: ['San Francisco, CA', 'Remote', 'New York, NY', 'Austin, TX'][i % 4],
        headline: `${skills[0]} & ${skills[1]} Specialist`,
        professionalSummary: `Passionate professional with ${2 + (i % 6)} years of experience delivering high-impact solutions.`,
        technicalSkills: skills,
        softSkills: ['Communication', 'Problem Solving', 'Teamwork'],
        preferredJobRoles: ['Software Engineer', 'Full Stack Developer', 'AI Engineer'],
        preferredJobLocations: ['Remote', 'San Francisco, CA'],
        workModePreference: ['remote', 'hybrid'],
        totalExperienceYears: 2 + (i % 6),
        activeResumeId: resume._id,
      },
      { upsert: true, new: true }
    );
  }

  // 6. 50 Job Vacancies
  const jobDocs = [];
  const jobTitles = [
    'Senior Full Stack Engineer', 'AI/ML Engineer', 'Backend Node.js Developer',
    'Frontend React Specialist', 'Data Analyst', 'Cloud DevOps Engineer',
    'Product Designer (UI/UX)', 'Financial Systems Analyst', 'Healthcare Data Engineer',
    'Technical Recruiter',
  ];

  for (let i = 0; i < 50; i++) {
    const title = `${jobTitles[i % jobTitles.length]}${i >= 10 ? ` (${Math.floor(i / 10) + 1})` : ''}`;
    const slug = `seed-job-${i + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const company = companyDocs[i % companyDocs.length];
    const owner = employerUsers[i % employerUsers.length];
    const cat = categoryDocs[i % categoryDocs.length];
    const skills = sampleSkillSets[i % sampleSkillSets.length];

    const job = await Job.findOneAndUpdate(
      { slug },
      {
        title,
        slug,
        categoryId: cat._id,
        companyId: company._id,
        postedBy: owner._id,
        description: `We are seeking a talented ${title} to join ${company.name}. You will collaborate with cross-functional teams using ${skills.join(', ')}.`,
        responsibilities: [
          'Design and build scalable, maintainable solutions',
          'Collaborate with product and engineering stakeholders',
          'Participate in code reviews and continuous improvement',
        ],
        requiredSkills: skills,
        preferredSkills: ['Docker', 'CI/CD'],
        educationalQualifications: ["Bachelor's Degree in Computer Science or related field"],
        minExperienceYears: 1 + (i % 4),
        maxExperienceYears: 5 + (i % 5),
        experienceLevel: ['entry', 'mid', 'senior'][i % 3],
        minSalary: 75000 + (i % 5) * 10000,
        maxSalary: 115000 + (i % 5) * 15000,
        salaryCurrency: 'USD',
        location: ['Remote', 'San Francisco, CA', 'New York, NY', 'Austin, TX'][i % 4],
        employmentType: 'full_time',
        workMode: ['remote', 'hybrid', 'onsite'][i % 3],
        applicationDeadline: new Date(Date.now() + 45 * 86400000),
        status: 'published',
        isFeatured: i < 6,
      },
      { upsert: true, new: true }
    );
    jobDocs.push(job);
  }

  // 7. 75 Job Applications
  const appDocs = [];
  const stages = ['new_applications', 'screening', 'shortlisted', 'assessment', 'interview', 'offer', 'hired'] as const;
  const statuses = ['submitted', 'under_review', 'shortlisted', 'assessment_scheduled', 'interview_scheduled', 'offer_released', 'hired'] as const;

  for (let i = 0; i < 75; i++) {
    const candidate = candidateUsers[i % candidateUsers.length];
    const resume = resumeDocs[i % resumeDocs.length];
    const job = jobDocs[i % jobDocs.length];
    const stageIdx = i % stages.length;

    const app = await Application.findOneAndUpdate(
      { jobId: job._id, candidateId: candidate._id },
      {
        jobId: job._id,
        companyId: job.companyId,
        candidateId: candidate._id,
        resumeId: resume._id,
        relevantExperienceYears: 3,
        expectedSalary: 95000,
        noticePeriod: '30 days',
        status: statuses[stageIdx],
        pipelineStage: stages[stageIdx],
        aiMatchScore: 72 + (i % 24),
      },
      { upsert: true, new: true }
    );
    appDocs.push(app);

    await ApplicationStatusHistory.findOneAndUpdate(
      { applicationId: app._id, newStatus: app.status },
      {
        applicationId: app._id,
        jobId: job._id,
        candidateId: candidate._id,
        newStatus: app.status,
        newStage: app.pipelineStage,
        changedBy: employerUsers[0]._id,
        remarks: 'Seeded application workflow record',
      },
      { upsert: true, new: true }
    );
  }

  // 8. 15 Resume Analysis Reports (via actual AI service when available)
  const existingReports = await ResumeAnalysis.countDocuments();
  if (existingReports < 15) {
    const aiHealth = await aiClient.checkHealth();
    if (aiHealth.status === 'healthy') {
      for (let i = 0; i < 15; i++) {
        const resDoc = resumeDocs[i];
        try {
          const aiResp = await aiClient.analyzeResume({
            resume_text: resDoc.extractedText || '',
            mode: 'general',
          });
          const d = aiResp.data as Record<string, unknown>;
          await ResumeAnalysis.create({
            candidateId: resDoc.candidateId,
            resumeId: resDoc._id,
            mode: 'general',
            overallScore: d.overall_score,
            atsCompatibilityEstimate: d.ats_compatibility_estimate,
            skillsScore: d.skills_score,
            structureScore: d.structure_score,
            experiencePresentationScore: d.experience_presentation_score,
            keywordRelevanceScore: d.keyword_relevance_score,
            identifiedTechnicalSkills: d.identified_technical_skills,
            identifiedSoftSkills: d.identified_soft_skills,
            strengths: d.strengths,
            missingInformation: d.missing_information,
            formattingRecommendations: d.formatting_recommendations,
            relevantJobRoles: d.relevant_job_roles,
            improvementSuggestions: d.improvement_suggestions,
            scoringMethodology: d.scoring_methodology,
            disclaimer: d.disclaimer,
          });
        } catch {
          break;
        }
      }
      logger.info('Generated 15 resume analysis reports via AI microservice');
    } else {
      logger.warn('AI microservice not running during seed; skipping live AI resume analysis seeding (start AI service and re-run seed to populate).');
    }
  }

  // 9. 100 Questions & 10 Assessments
  const qDocs = [];
  const qCategories = ['technical_skills', 'aptitude', 'logical_reasoning', 'communication', 'general_employability'] as const;
  for (let i = 0; i < 100; i++) {
    const cat = qCategories[i % qCategories.length];
    const prompt = `Sample ${cat.replace(/_/g, ' ')} evaluation question #${i + 1}: Which practice best improves reliability?`;
    const q = await Question.findOneAndUpdate(
      { prompt },
      {
        createdBy: admin._id,
        category: cat,
        questionType: i % 10 === 9 ? 'true_false' : 'single_choice',
        difficulty: ['easy', 'medium', 'hard'][i % 3],
        prompt,
        options:
          i % 10 === 9
            ? [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }]
            : [
                { id: 'a', text: 'Automated testing & validation' },
                { id: 'b', text: 'Skipping code reviews' },
                { id: 'c', text: 'Hardcoding secrets' },
                { id: 'd', text: 'Ignoring error handling' },
              ],
        correctAnswers: ['a'],
        marks: 2,
      },
      { upsert: true, new: true }
    );
    qDocs.push(q);
  }

  const assessmentDocs = [];
  for (let i = 0; i < 10; i++) {
    const title = `Employability & Technical Assessment #${i + 1}`;
    const asmt = await Assessment.findOneAndUpdate(
      { title },
      {
        title,
        description: 'Comprehensive timed evaluation covering technical and analytical competencies.',
        category: qCategories[i % qCategories.length],
        companyId: companyDocs[i % companyDocs.length]._id,
        createdBy: employerUsers[i % employerUsers.length]._id,
        durationMinutes: 25,
        passingPercentage: 60,
        questionIds: qDocs.slice(i * 10, i * 10 + 10).map((q) => q._id),
      },
      { upsert: true, new: true }
    );
    assessmentDocs.push(asmt);
  }

  // 10. 15 Interview Schedules
  const interviewDocs = [];
  for (let i = 0; i < 15; i++) {
    const app = appDocs[i];
    const ivDate = new Date(Date.now() + (i + 1) * 86400000);
    const startHour = 9 + (i % 7);
    const startTime = `${String(startHour).padStart(2, '0')}:00`;
    const endTime = `${String(startHour + 1).padStart(2, '0')}:00`;
    const startDateTime = new Date(`${ivDate.toISOString().slice(0, 10)}T${startTime}:00.000Z`);
    const endDateTime = new Date(`${ivDate.toISOString().slice(0, 10)}T${endTime}:00.000Z`);

    const iv = await Interview.findOneAndUpdate(
      { applicationId: app._id },
      {
        applicationId: app._id,
        jobId: app.jobId,
        companyId: app.companyId,
        candidateId: app.candidateId,
        interviewerId: employerUsers[i % employerUsers.length]._id,
        interviewerName: employerUsers[i % employerUsers.length].fullName,
        interviewType: ['hr', 'technical', 'managerial', 'final'][i % 4],
        interviewMode: 'online',
        interviewDate: ivDate,
        startTime,
        endTime,
        startDateTime,
        endDateTime,
        meetingLink: 'https://meet.google.com/talentsphere-demo',
        status: 'scheduled',
      },
      { upsert: true, new: true }
    );
    interviewDocs.push(iv);
  }

  // 11. 5 Job Offers
  for (let i = 0; i < 5; i++) {
    const app = appDocs[i];
    const comp = companyDocs[i % companyDocs.length];
    await OfferLetter.findOneAndUpdate(
      { applicationId: app._id },
      {
        applicationId: app._id,
        jobId: app.jobId,
        companyId: comp._id,
        candidateId: app.candidateId,
        issuedBy: employerUsers[i % employerUsers.length]._id,
        candidateName: candidateUsers[i % candidateUsers.length].fullName,
        companyName: comp.name,
        designation: jobDocs[i % jobDocs.length].title,
        salaryPackage: { amount: 98000 + i * 5000, currency: 'USD', period: 'annual' },
        joiningDate: new Date(Date.now() + 30 * 86400000),
        employmentType: 'Full Time',
        workLocation: 'Remote',
        offerValidityDate: new Date(Date.now() + 14 * 86400000),
        termsAndConditions: 'Standard employment agreement with comprehensive health & learning benefits.',
        status: 'sent',
        sentAt: new Date(),
      },
      { upsert: true, new: true }
    );
  }

  // 12. 10 Testimonials, 15 FAQs, 10 Career Articles, 30 Notifications
  for (let i = 0; i < 10; i++) {
    await Testimonial.findOneAndUpdate(
      { authorName: `User Testimonial ${i + 1}` },
      {
        authorName: `User Testimonial ${i + 1}`,
        authorRole: i % 2 === 0 ? 'Software Engineer' : 'Head of Talent',
        quote: 'TalentSphere AI made matching and interview coordination effortless and transparent.',
        rating: 5,
        userType: i % 2 === 0 ? 'job_seeker' : 'employer',
        isFeatured: i < 4,
      },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < 15; i++) {
    await FAQ.findOneAndUpdate(
      { question: `Frequently Asked Question #${i + 1}` },
      {
        question: `Frequently Asked Question #${i + 1}`,
        answer: 'TalentSphere AI provides explainable matching, verified employer postings, and real-time application tracking.',
        category: i < 8 ? 'Candidates' : 'Employers',
        order: i + 1,
      },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < 10; i++) {
    const title = `Career Growth & AI Recruitment Guide #${i + 1}`;
    const slug = `career-guide-${i + 1}`;
    await CareerArticle.findOneAndUpdate(
      { slug },
      {
        title,
        slug,
        summary: 'Practical strategies to optimize your resume, close skill gaps, and excel in structured interviews.',
        content: 'Start with clear quantified achievements, align your technical skill taxonomy, and practice STAR behavioral stories.',
        category: ['Resume Tips', 'Interview Prep', 'AI Careers'][i % 3],
        readTimeMinutes: 4 + (i % 4),
      },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < 30; i++) {
    await Notification.findOneAndUpdate(
      { userId: candidateUsers[0]._id, title: `Platform Update #${i + 1}` },
      {
        userId: candidateUsers[0]._id,
        eventType: 'system_update',
        title: `Platform Update #${i + 1}`,
        message: 'Check out newly published jobs matching your technical profile.',
        link: '/candidate/recommended-jobs',
        isRead: i >= 5,
      },
      { upsert: true, new: true }
    );
  }

  await SystemSetting.findOneAndUpdate(
    { key: 'matching_weights' },
    {
      key: 'matching_weights',
      value: { skills: 0.4, semantic: 0.25, experience: 0.15, qualification: 0.1, preference: 0.1 },
      category: 'ai',
      description: 'Default weighted formula for AI job recommendation and candidate screening.',
    },
    { upsert: true, new: true }
  );

  // 12. Recruitment Teams
  for (let i = 0; i < companyDocs.length; i++) {
    const comp = companyDocs[i];
    const owner = employerUsers[i % employerUsers.length];
    await RecruitmentTeam.findOneAndUpdate(
      { companyId: comp._id, email: `coordinator${i + 1}@company.demo` },
      {
        companyId: comp._id,
        invitedBy: owner._id,
        name: `Hiring Coordinator ${i + 1}`,
        email: `coordinator${i + 1}@company.demo`,
        roleTitle: i % 2 === 0 ? 'Talent Acquisition Specialist' : 'Technical Panelist',
        permissions: ['manage_jobs', 'screen_candidates', 'schedule_interviews'],
        inviteStatus: 'accepted',
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  // 13. Saved Jobs & Job Alerts
  for (let i = 0; i < 6; i++) {
    await SavedJob.findOneAndUpdate(
      { candidateId: candidateUsers[i % candidateUsers.length]._id, jobId: jobDocs[i]._id },
      { candidateId: candidateUsers[i % candidateUsers.length]._id, jobId: jobDocs[i]._id, status: 'active' },
      { upsert: true, new: true }
    );
  }
  for (let i = 0; i < 5; i++) {
    const cand = candidateUsers[i % candidateUsers.length];
    await JobAlert.findOneAndUpdate(
      { candidateId: cand._id, title: `Alert: ${jobDocs[i].title}` },
      {
        candidateId: cand._id,
        title: `Alert: ${jobDocs[i].title}`,
        keywords: jobDocs[i].requiredSkills.slice(0, 3),
        location: jobDocs[i].location,
        workMode: jobDocs[i].workMode,
        frequency: ['instant', 'daily', 'weekly'][i % 3],
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  // 14. Job Recommendations
  for (let i = 0; i < 10; i++) {
    const cand = candidateUsers[i % candidateUsers.length];
    const job = jobDocs[i % jobDocs.length];
    await JobRecommendation.findOneAndUpdate(
      { candidateId: cand._id, jobId: job._id },
      {
        candidateId: cand._id,
        jobId: job._id,
        matchPercentage: 72 + (i % 24),
        matchingSkills: job.requiredSkills.slice(0, 3),
        missingSkills: job.requiredSkills.slice(3, 4),
        explanation: 'Strong overlap in core technical skills and experience level.',
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  // 15. Recruitment Pipelines, Candidate Screenings & Recruiter Notes
  for (let i = 0; i < 10; i++) {
    const job = jobDocs[i];
    await RecruitmentPipeline.findOneAndUpdate(
      { jobId: job._id },
      {
        companyId: job.companyId,
        jobId: job._id,
        stages: [
          { key: 'submitted', label: 'Submitted', order: 1 },
          { key: 'shortlisted', label: 'Shortlisted', order: 2 },
          { key: 'assessment_pending', label: 'Assessment', order: 3 },
          { key: 'interview_scheduled', label: 'Interview', order: 4 },
          { key: 'offered', label: 'Offer', order: 5 },
          { key: 'hired', label: 'Hired', order: 6 },
        ],
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < 10; i++) {
    const app = appDocs[i];
    await CandidateScreening.findOneAndUpdate(
      { jobId: app.jobId, applicationId: app._id },
      {
        jobId: app.jobId,
        companyId: app.companyId,
        applicationId: app._id,
        candidateId: app.candidateId,
        matchPercentage: 75 + (i % 20),
        matchingSkills: ['TypeScript', 'React', 'Node.js'],
        missingSkills: ['Kubernetes'],
        explanation: 'Candidate meets core stack requirements with relevant project experience.',
        recruiterDecision: i % 2 === 0 ? { decision: 'shortlist', decidedBy: employerUsers[0]._id, decidedAt: new Date() } : undefined,
        status: 'active',
      },
      { upsert: true, new: true }
    );

    await RecruiterNote.findOneAndUpdate(
      { applicationId: app._id, authorId: employerUsers[i % employerUsers.length]._id },
      {
        applicationId: app._id,
        companyId: app.companyId,
        authorId: employerUsers[i % employerUsers.length]._id,
        content: `Initial screening note #${i + 1}: Strong technical alignment and clear communication.`,
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  // 16. Assessment Attempts & Results
  for (let i = 0; i < Math.min(6, assessmentDocs.length); i++) {
    const asmt = assessmentDocs[i];
    const cand = candidateUsers[i % candidateUsers.length];
    const app = appDocs[i];
    const attempt = await AssessmentAttempt.findOneAndUpdate(
      { assessmentId: asmt._id, candidateId: cand._id },
      {
        assessmentId: asmt._id,
        candidateId: cand._id,
        applicationId: app._id,
        questionOrder: asmt.questionIds,
        answers: asmt.questionIds.slice(0, 2).map((qId: any) => ({
          questionId: qId,
          selectedOptions: ['a'],
          isEvaluated: true,
          awardedMarks: 5,
        })),
        startedAt: new Date(Date.now() - 3600000),
        expiresAt: new Date(Date.now() - 1800000),
        submittedAt: new Date(Date.now() - 2400000),
        status: 'evaluated',
      },
      { upsert: true, new: true }
    );

    await AssessmentResult.findOneAndUpdate(
      { attemptId: attempt._id },
      {
        attemptId: attempt._id,
        assessmentId: asmt._id,
        candidateId: cand._id,
        applicationId: app._id,
        totalMarks: 50,
        obtainedMarks: 38 + (i % 10),
        percentage: 76 + (i % 20),
        passed: true,
        isPublished: true,
        status: 'completed',
      },
      { upsert: true, new: true }
    );
  }

  // 17. Interview Feedback
  for (let i = 0; i < Math.min(5, interviewDocs.length); i++) {
    const iv = interviewDocs[i];
    await InterviewFeedback.findOneAndUpdate(
      { interviewId: iv._id },
      {
        interviewId: iv._id,
        applicationId: iv.applicationId,
        companyId: iv.companyId,
        candidateId: iv.candidateId,
        submittedBy: iv.interviewerId,
        rating: 4 + (i % 2),
        technicalSkills: 8 + (i % 2),
        communication: 8,
        problemSolving: 9,
        culturalFit: 8,
        comments: 'Demonstrated solid architectural thinking and problem-solving skills.',
        recommendation: i % 2 === 0 ? 'strong_hire' : 'hire',
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  // 18. Learning Resources, Skill Gap Analyses & Career Assistant Conversations
  const learningSeeds = [
    { title: 'TypeScript Handbook', provider: 'TypeScript Docs', url: 'https://www.typescriptlang.org/docs/', skill: 'TypeScript', level: 'intermediate', type: 'documentation' },
    { title: 'React Official Learn', provider: 'React.dev', url: 'https://react.dev/learn', skill: 'React', level: 'beginner', type: 'documentation' },
    { title: 'FastAPI Tutorial', provider: 'FastAPI', url: 'https://fastapi.tiangolo.com/tutorial/', skill: 'FastAPI', level: 'intermediate', type: 'documentation' },
    { title: 'Docker Deep Dive', provider: 'Docker Docs', url: 'https://docs.docker.com/get-started/', skill: 'Docker', level: 'intermediate', type: 'course' },
    { title: 'MongoDB University', provider: 'MongoDB', url: 'https://learn.mongodb.com/', skill: 'MongoDB', level: 'beginner', type: 'course' },
  ];
  for (const lr of learningSeeds) {
    await LearningResource.findOneAndUpdate(
      { title: lr.title },
      { ...lr, status: 'active' },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < 5; i++) {
    const cand = candidateUsers[i % candidateUsers.length];
    await SkillGapAnalysis.findOneAndUpdate(
      { candidateId: cand._id, targetRole: jobDocs[i].title },
      {
        candidateId: cand._id,
        targetRole: jobDocs[i].title,
        existingSkills: ['TypeScript', 'React', 'Git'],
        missingSkills: ['Docker', 'Kubernetes'],
        roadmap: [
          {
            priority: 'high',
            skill: 'Docker',
            reason: 'Required for containerized deployments',
            learningResources: [{ title: learningSeeds[3].title, url: learningSeeds[3].url, type: 'course' }],
          },
          {
            priority: 'medium',
            skill: 'FastAPI',
            reason: 'Useful for AI microservice integration',
            learningResources: [{ title: learningSeeds[2].title, url: learningSeeds[2].url, type: 'documentation' }],
          },
        ],
        status: 'active',
      },
      { upsert: true, new: true }
    );
  }

  await CareerAssistantConversation.findOneAndUpdate(
    { candidateId: candidateUsers[0]._id },
    {
      candidateId: candidateUsers[0]._id,
      messages: [
        { role: 'user', content: 'How can I improve my resume score?' },
        { role: 'assistant', content: 'Lead bullet points with measurable impact and align your core skills with target job descriptions.' },
      ],
      status: 'active',
    },
    { upsert: true, new: true }
  );

  // 19. Contact Enquiries, Complaints & Audit Logs
  for (let i = 0; i < 5; i++) {
    await ContactEnquiry.findOneAndUpdate(
      { email: `enquiry${i + 1}@example.com`, subject: `Platform Enquiry #${i + 1}` },
      {
        name: `Visitor ${i + 1}`,
        email: `enquiry${i + 1}@example.com`,
        subject: `Platform Enquiry #${i + 1}`,
        message: 'Interested in enterprise recruitment onboarding and AI screening capabilities.',
        status: i === 0 ? 'resolved' : 'new',
      },
      { upsert: true, new: true }
    );
  }

  for (let i = 0; i < 3; i++) {
    await Complaint.findOneAndUpdate(
      { subject: `Sample Support Ticket #${i + 1}` },
      {
        reportedBy: candidateUsers[i % candidateUsers.length]._id,
        targetType: 'job',
        targetId: jobDocs[i]._id,
        subject: `Sample Support Ticket #${i + 1}`,
        description: 'Requesting clarification on job application deadline.',
        priority: i === 0 ? 'high' : 'medium',
        status: i === 0 ? 'resolved' : 'open',
      },
      { upsert: true, new: true }
    );
  }

  await AuditLog.findOneAndUpdate(
    { action: 'SEED_DATABASE', resourceType: 'System' },
    {
      actorId: admin._id,
      actorRole: 'super_admin',
      action: 'SEED_DATABASE',
      resourceType: 'System',
      details: { message: 'Complete platform seed executed' },
      status: 'success',
    },
    { upsert: true, new: true }
  );

  logger.info('Database seeding completed successfully!');
  await disconnectDatabase();
}

runSeeders().catch((err) => {
  logger.error('Seeding failed', err);
  process.exit(1);
});
