import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app';
import { User, JobCategory, Resume, Question, Assessment } from '../models';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Employer Recruitment CRM & Organization Isolation Tests', () => {
  let adminToken = '';
  let empAToken = '';
  let empBToken = '';
  let candToken = '';
  let candId = '';
  let compAId = '';
  let categoryId = '';
  let jobAId = '';
  let appAId = '';
  let questionAId = '';
  let assessAId = '';
  let offerAId = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const adminPass = await bcrypt.hash('Admin@123', 10);
    await User.create({
      fullName: 'Admin',
      email: 'admin@emp.test',
      passwordHash: adminPass,
      role: 'super_admin',
      status: 'active',
      isEmailVerified: true,
    });
    adminToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'admin@emp.test', password: 'Admin@123' })
    ).body.data.accessToken;

    const cat = await JobCategory.create({ name: 'Engineering', slug: 'engineering', isTrending: true });
    categoryId = cat._id.toString();

    // Register Employer A & approve Company A
    const regA = await request(app).post('/api/v1/auth/register/employer').send({
      fullName: 'Emp A',
      email: 'empa@compa.test',
      password: 'Password123',
      designation: 'HR',
      companyName: 'Company A',
      industry: 'IT',
      companySize: '50-200',
      headquarters: 'NYC',
      description: 'Company A description.',
    });
    compAId = regA.body.data.company.id;
    empAToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'empa@compa.test', password: 'Password123' })
    ).body.data.accessToken;

    await request(app)
      .patch(`/api/v1/admin/companies/${compAId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'approved' });

    // Register Employer B (separate organization)
    await request(app).post('/api/v1/auth/register/employer').send({
      fullName: 'Emp B',
      email: 'empb@compb.test',
      password: 'Password123',
      designation: 'HR',
      companyName: 'Company B',
      industry: 'Finance',
      companySize: '10-50',
      headquarters: 'Boston',
      description: 'Company B description.',
    });
    empBToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'empb@compb.test', password: 'Password123' })
    ).body.data.accessToken;

    // Register Candidate & apply to Company A
    const candReg = await request(app).post('/api/v1/auth/register/job-seeker').send({
      fullName: 'Sam Candidate',
      email: 'sam@cand.test',
      password: 'Password123',
    });
    candId = candReg.body.data.user.id;
    candToken = (
      await request(app).post('/api/v1/auth/login').send({ email: 'sam@cand.test', password: 'Password123' })
    ).body.data.accessToken;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('Validates job salary/experience ranges, duplicates job, and returns job analytics', async () => {
    const badSalary = await request(app)
      .post('/api/v1/employers/jobs')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({
        title: 'Invalid Salary Job',
        categoryId,
        description: 'Test',
        requiredSkills: ['React'],
        location: 'Remote',
        minSalary: 120000,
        maxSalary: 80000,
        applicationDeadline: new Date(Date.now() + 10 * 86400000).toISOString(),
      });
    expect(badSalary.status).toBe(400);

    const jobRes = await request(app)
      .post('/api/v1/employers/jobs')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({
        title: 'Senior TypeScript Engineer',
        categoryId,
        description: 'Build scalable web apps.',
        requiredSkills: ['TypeScript', 'React'],
        location: 'Remote',
        minSalary: 80000,
        maxSalary: 120000,
        applicationDeadline: new Date(Date.now() + 15 * 86400000).toISOString(),
        status: 'published',
      });
    expect(jobRes.status).toBe(201);
    jobAId = jobRes.body.data._id;

    const dupRes = await request(app)
      .post(`/api/v1/employers/jobs/${jobAId}/duplicate`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(dupRes.status).toBe(201);
    expect(dupRes.body.data.status).toBe('draft');

    const detailRes = await request(app)
      .get(`/api/v1/employers/jobs/${jobAId}`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.analytics).toBeDefined();
  });

  it('Submits verification documents without allowing self-approval', async () => {
    const verRes = await request(app)
      .post('/api/v1/employers/company/verification')
      .set('Authorization', `Bearer ${empBToken}`)
      .send({
        verificationDocuments: [{ name: 'Tax ID', url: 'https://example.com/tax.pdf' }],
        notes: 'Submitted docs',
      });
    expect(verRes.status).toBe(200);
    expect(verRes.body.data.verificationStatus).toBe('pending');
  });

  it('Allows Employer A to view 10-tab candidate details & compare, while blocking Employer B (403/404)', async () => {
    const resume = await Resume.create({
      candidateId: candId,
      fileName: 'sam.pdf',
      originalName: 'sam.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
      storagePath: 'uploads/resumes/sam.pdf',
      extractedText: 'TypeScript React developer',
    });

    const appRes = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candToken}`)
      .send({ jobId: jobAId, resumeId: resume._id.toString() });
    expect(appRes.status).toBe(201);
    appAId = appRes.body.data._id;

    // Employer A can view candidate 10-tab details & compare
    const candDetailA = await request(app)
      .get(`/api/v1/employers/candidates/${candId}`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(candDetailA.status).toBe(200);
    expect(candDetailA.body.data.applications.length).toBe(1);

    const compareA = await request(app)
      .get(`/api/v1/employers/compare/${jobAId}`)
      .set('Authorization', `Bearer ${empAToken}`);
    expect(compareA.status).toBe(200);
    expect(compareA.body.data.comparisons.length).toBe(1);

    // Employer B is strictly blocked from Candidate details, Job details, and Comparison
    const candDetailB = await request(app)
      .get(`/api/v1/employers/candidates/${candId}`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(candDetailB.status).toBe(403);

    const jobDetailB = await request(app)
      .get(`/api/v1/employers/jobs/${jobAId}`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(jobDetailB.status).toBe(404);

    const compareB = await request(app)
      .get(`/api/v1/employers/compare/${jobAId}`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(compareB.status).toBe(404);
  });

  it('Enforces organization isolation on private questions, assessments, offers, and analytics', async () => {
    const qRes = await request(app)
      .post('/api/v1/questions')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({
        category: 'technical_skills',
        questionType: 'single_choice',
        difficulty: 'easy',
        prompt: 'Company A private question?',
        options: [{ id: 'a', text: 'Yes' }, { id: 'b', text: 'No' }],
        correctAnswers: ['a'],
        marks: 2,
      });
    expect(qRes.status).toBe(201);
    questionAId = qRes.body.data._id;

    // Employer B cannot edit or delete Employer A's private question
    const editQB = await request(app)
      .put(`/api/v1/questions/${questionAId}`)
      .set('Authorization', `Bearer ${empBToken}`)
      .send({ prompt: 'Hacked' });
    expect(editQB.status).toBe(404);

    const assessRes = await request(app)
      .post('/api/v1/assessments')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({ title: 'Company A Assessment', category: 'technical_skills', durationMinutes: 20, questionIds: [questionAId] });
    expect(assessRes.status).toBe(201);
    assessAId = assessRes.body.data._id;

    const assessEditB = await request(app)
      .put(`/api/v1/assessments/${assessAId}`)
      .set('Authorization', `Bearer ${empBToken}`)
      .send({ isPublished: false });
    expect(assessEditB.status).toBe(404);

    // Employer A creates offer & Employer B cannot withdraw it
    const offerRes = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${empAToken}`)
      .send({
        applicationId: appAId,
        designation: 'Senior TypeScript Engineer',
        salaryPackage: { amount: 105000, currency: 'USD', period: 'annual' },
        joiningDate: new Date(Date.now() + 20 * 86400000).toISOString(),
        employmentType: 'Full Time',
        workLocation: 'Remote',
        offerValidityDate: new Date(Date.now() + 10 * 86400000).toISOString(),
        termsAndConditions: 'Standard terms.',
      });
    expect(offerRes.status).toBe(201);
    offerAId = offerRes.body.data._id;

    const withdrawB = await request(app)
      .patch(`/api/v1/offers/${offerAId}/withdraw`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(withdrawB.status).toBe(404);

    // Employer B dashboard analytics must show 0 jobs and 0 applicants
    const analyticsB = await request(app)
      .get('/api/v1/reports/employer')
      .set('Authorization', `Bearer ${empBToken}`);
    expect(analyticsB.status).toBe(200);
    expect(analyticsB.body.data.kpis.totalJobs).toBe(0);
    expect(analyticsB.body.data.kpis.totalApplicants).toBe(0);
  });
});
