import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app';
import {
  User,
  Company,
  JobCategory,
  Job,
  Resume,
  Application,
  OfferLetter,
} from '../models';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Candidate Portal & Data Isolation Tests', () => {
  let candAToken = '';
  let candAId = '';
  let candBToken = '';
  let candBId = '';
  let empId = '';
  let companyId = '';
  let jobId = '';
  let resumeAId = '';
  let resumeAPath = '';
  let appAId = '';
  let expiredOfferAId = '';
  let activeOfferAId = '';
  let alertAId = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    // Register Candidate A (attempting role escalation should still produce job_seeker)
    const regA = await request(app).post('/api/v1/auth/register/job-seeker').send({
      fullName: 'Candidate Alpha',
      email: 'cand.alpha@test.com',
      password: 'Password123',
      mobileNumber: '9876543210',
      role: 'super_admin',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.data.user.role).toBe('job_seeker');
    candAId = regA.body.data.user.id;
    const loginA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'cand.alpha@test.com', password: 'Password123' });
    expect(loginA.status).toBe(200);
    candAToken = loginA.body.data.accessToken;

    // Register Candidate B
    const regB = await request(app).post('/api/v1/auth/register/job-seeker').send({
      fullName: 'Candidate Beta',
      email: 'cand.beta@test.com',
      password: 'Password123',
      mobileNumber: '9876543211',
    });
    expect(regB.status).toBe(201);
    candBId = regB.body.data.user.id;
    const loginB = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'cand.beta@test.com', password: 'Password123' });
    expect(loginB.status).toBe(200);
    candBToken = loginB.body.data.accessToken;

    // Seed Employer, Company, Category, Job
    const passHash = await bcrypt.hash('Password123', 10);
    const emp = await User.create({
      fullName: 'Recruiter One',
      email: 'recruiter@candtest.com',
      passwordHash: passHash,
      role: 'employer',
      status: 'active',
      isEmailVerified: true,
    });
    empId = emp._id.toString();

    const comp = await Company.create({
      name: 'Alpha Tech Corp',
      slug: 'alpha-tech-corp',
      ownerId: emp._id,
      industry: 'Technology',
      description: 'Enterprise software and AI solutions.',
      companySize: '51-200',
      headquarters: 'Bengaluru, India',
      contactEmail: 'hr@alphatech.test',
      verificationStatus: 'approved',
      isActive: true,
    });
    companyId = comp._id.toString();

    const cat = await JobCategory.create({ name: 'Software', slug: 'software', isTrending: true });

    const job = await Job.create({
      title: 'Backend TypeScript Developer',
      slug: 'backend-ts-dev-candtest',
      companyId: comp._id,
      postedBy: emp._id,
      categoryId: cat._id,
      description: 'Build scalable Node.js and MongoDB APIs.',
      requiredSkills: ['TypeScript', 'Node.js', 'MongoDB'],
      location: 'Remote',
      workMode: 'remote',
      employmentType: 'full_time',
      status: 'published',
      approvalStatus: 'approved',
      applicationDeadline: new Date(Date.now() + 14 * 86400000),
    });
    jobId = job._id.toString();

    // Seed a real temporary resume file for Candidate A
    const tmpDir = path.join(process.cwd(), 'uploads', 'test-resumes');
    fs.mkdirSync(tmpDir, { recursive: true });
    resumeAPath = path.join(tmpDir, `alpha-resume-${Date.now()}.pdf`);
    fs.writeFileSync(resumeAPath, '%PDF-1.4 Test Resume Content');

    const resDoc = await Resume.create({
      candidateId: new mongoose.Types.ObjectId(candAId),
      fileName: 'alpha-resume.pdf',
      originalName: 'alpha-resume.pdf',
      mimeType: 'application/pdf',
      fileSize: 29,
      storagePath: resumeAPath,
      extractedText: 'TypeScript Node.js MongoDB',
      isDefault: true,
      isActive: true,
    });
    resumeAId = resDoc._id.toString();

    const appDoc = await Application.create({
      jobId: job._id,
      companyId: comp._id,
      candidateId: new mongoose.Types.ObjectId(candAId),
      resumeId: resDoc._id,
      coverLetter: 'Excited to apply for Backend TypeScript Developer.',
      status: 'submitted',
    });
    appAId = appDoc._id.toString();

    const expiredOffer = await OfferLetter.create({
      applicationId: appDoc._id,
      jobId: job._id,
      companyId: comp._id,
      candidateId: new mongoose.Types.ObjectId(candAId),
      candidateName: 'Candidate Alpha',
      issuedBy: emp._id,
      designation: 'Backend Developer',
      companyName: 'Alpha Tech Corp',
      employmentType: 'full_time',
      workLocation: 'Remote',
      termsAndConditions: 'Standard employment terms apply.',
      salaryPackage: { amount: 90000, currency: 'USD', period: 'annual' },
      joiningDate: new Date(Date.now() + 30 * 86400000),
      offerValidityDate: new Date(Date.now() - 2 * 86400000), // Expired 2 days ago
      status: 'sent',
    });
    expiredOfferAId = expiredOffer._id.toString();

    const job2 = await Job.create({
      title: 'Senior Backend TypeScript Developer',
      slug: 'senior-backend-ts-dev-candtest',
      companyId: comp._id,
      postedBy: emp._id,
      categoryId: cat._id,
      description: 'Lead scalable Node.js and MongoDB APIs.',
      requiredSkills: ['TypeScript', 'Node.js', 'MongoDB'],
      location: 'Remote',
      workMode: 'remote',
      employmentType: 'full_time',
      status: 'published',
      approvalStatus: 'approved',
      applicationDeadline: new Date(Date.now() + 14 * 86400000),
    });

    const appDoc2 = await Application.create({
      jobId: job2._id,
      companyId: comp._id,
      candidateId: new mongoose.Types.ObjectId(candAId),
      resumeId: resDoc._id,
      coverLetter: 'Excited to apply for Senior Backend TypeScript Developer.',
      status: 'submitted',
    });

    const activeOffer = await OfferLetter.create({
      applicationId: appDoc2._id,
      jobId: job2._id,
      companyId: comp._id,
      candidateId: new mongoose.Types.ObjectId(candAId),
      candidateName: 'Candidate Alpha',
      issuedBy: emp._id,
      designation: 'Senior Backend Developer',
      companyName: 'Alpha Tech Corp',
      employmentType: 'full_time',
      workLocation: 'Remote',
      termsAndConditions: 'Standard employment terms apply.',
      salaryPackage: { amount: 110000, currency: 'USD', period: 'annual' },
      joiningDate: new Date(Date.now() + 30 * 86400000),
      offerValidityDate: new Date(Date.now() + 7 * 86400000),
      status: 'sent',
    });
    activeOfferAId = activeOffer._id.toString();
  });

  afterAll(async () => {
    if (resumeAPath && fs.existsSync(resumeAPath)) {
      fs.unlinkSync(resumeAPath);
    }
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('returns profile with dynamic fresher-friendly completion and missingItems', async () => {
    const upd = await request(app)
      .put('/api/v1/candidates/profile')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({
        fullName: 'Candidate Alpha',
        mobileNumber: '9876543210',
        currentLocation: 'Bengaluru',
        headline: 'Full Stack Developer',
        professionalSummary: 'Passionate fresher with strong TypeScript projects.',
        technicalSkills: ['TypeScript', 'Node.js', 'React'],
        education: [{ institution: 'IIT', degree: 'B.Tech', fieldOfStudy: 'CS' }],
        projects: [{ title: 'AI Job Portal', description: 'Built with MERN + FastAPI' }],
        preferredJobRoles: ['Backend Developer'],
      });
    expect(upd.status).toBe(200);
    expect(upd.body.data.profileCompletionPercentage).toBeGreaterThanOrEqual(70);

    const getRes = await request(app)
      .get('/api/v1/candidates/profile')
      .set('Authorization', `Bearer ${candAToken}`);
    expect(getRes.status).toBe(200);
    expect(Array.isArray(getRes.body.data.missingItems)).toBe(true);
  });

  it('returns all 10 KPIs and activity arrays on Candidate Dashboard', async () => {
    const res = await request(app)
      .get('/api/v1/candidates/dashboard')
      .set('Authorization', `Bearer ${candAToken}`);
    expect(res.status).toBe(200);
    const kpis = res.body.data.kpis;
    expect(kpis).toHaveProperty('totalApplications');
    expect(kpis).toHaveProperty('shortlistedApplications');
    expect(kpis).toHaveProperty('upcomingInterviews');
    expect(kpis).toHaveProperty('savedJobs');
    expect(kpis).toHaveProperty('recommendedJobs');
    expect(kpis).toHaveProperty('upcomingAssessments');
    expect(kpis).toHaveProperty('completedAssessments');
    expect(kpis).toHaveProperty('receivedOffers');
    expect(kpis).toHaveProperty('resumeQualityScore');
    expect(kpis).toHaveProperty('profileCompletion');
    expect(kpis.totalApplications).toBe(2);
    expect(kpis.receivedOffers).toBe(2);
  });

  it('supports Job Alert creation, pause/activate toggle, and blocks cross-candidate modification', async () => {
    const createRes = await request(app)
      .post('/api/v1/job-alerts')
      .set('Authorization', `Bearer ${candAToken}`)
      .send({ title: 'TS Remote', keywords: ['TypeScript', 'Remote'], frequency: 'daily' });
    expect(createRes.status).toBe(201);
    alertAId = createRes.body.data._id;
    expect(createRes.body.data.status).toBe('active');

    const pauseRes = await request(app)
      .patch(`/api/v1/job-alerts/${alertAId}`)
      .set('Authorization', `Bearer ${candAToken}`)
      .send({ status: 'paused' });
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.data.status).toBe('paused');

    // Candidate B cannot toggle or delete Candidate A's alert
    const crossPatch = await request(app)
      .patch(`/api/v1/job-alerts/${alertAId}`)
      .set('Authorization', `Bearer ${candBToken}`)
      .send({ status: 'active' });
    expect(crossPatch.status).toBe(404);

    const crossDel = await request(app)
      .delete(`/api/v1/job-alerts/${alertAId}`)
      .set('Authorization', `Bearer ${candBToken}`);
    expect(crossDel.status).toBe(404);
  });

  it('rejects expired offer responses and blocks Candidate B from Candidate A private data', async () => {
    const expRes = await request(app)
      .patch(`/api/v1/offers/${expiredOfferAId}/respond`)
      .set('Authorization', `Bearer ${candAToken}`)
      .send({ decision: 'accepted' });
    expect(expRes.status).toBe(400);
    expect(expRes.body.message).toMatch(/expired/i);

    // Candidate B isolation checks
    const timelineB = await request(app)
      .get(`/api/v1/applications/${appAId}/timeline`)
      .set('Authorization', `Bearer ${candBToken}`);
    expect(timelineB.status).toBe(403);

    const resumeB = await request(app)
      .get(`/api/v1/resumes/${resumeAId}/download`)
      .set('Authorization', `Bearer ${candBToken}`);
    expect(resumeB.status).toBe(403);

    const offerPdfB = await request(app)
      .get(`/api/v1/offers/${activeOfferAId}/pdf`)
      .set('Authorization', `Bearer ${candBToken}`);
    expect(offerPdfB.status).toBe(403);

    const offerRespB = await request(app)
      .patch(`/api/v1/offers/${activeOfferAId}/respond`)
      .set('Authorization', `Bearer ${candBToken}`)
      .send({ decision: 'accepted' });
    expect(offerRespB.status).toBe(404);
  });

  it('preserves historical resume file on disk when deleted while referenced by an application', async () => {
    const delRes = await request(app)
      .delete(`/api/v1/resumes/${resumeAId}`)
      .set('Authorization', `Bearer ${candAToken}`);
    expect(delRes.status).toBe(200);
    expect(fs.existsSync(resumeAPath)).toBe(true);

    const listRes = await request(app)
      .get('/api/v1/resumes')
      .set('Authorization', `Bearer ${candAToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(0);
  });
});
