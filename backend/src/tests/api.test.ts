import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app';
import { User, JobCategory, Resume, Question, Assessment } from '../models';

let mongod: MongoMemoryServer;
const app = createApp();

describe('TalentSphere AI Backend Integration Tests', () => {
  let adminToken = '';
  let employerToken = '';
  let candidateToken = '';
  let categoryId = '';
  let companyId = '';
  let jobId = '';
  let resumeId = '';
  let applicationId = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const adminPass = await bcrypt.hash('Admin@123', 10);
    await User.create({
      fullName: 'Test Admin',
      email: 'admin@test.demo',
      passwordHash: adminPass,
      role: 'super_admin',
      status: 'active',
      isEmailVerified: true,
    });

    const cat = await JobCategory.create({
      name: 'Software Engineering',
      slug: 'software-engineering',
      isTrending: true,
    });
    categoryId = cat._id.toString();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('GET /api/v1/health returns 200', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('Prevents self-assignment of super_admin during registration', async () => {
    const res = await request(app).post('/api/v1/auth/register/job-seeker').send({
      fullName: 'Jane Candidate',
      email: 'jane@test.demo',
      password: 'Password123',
      role: 'super_admin',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('job_seeker');
  });

  it('Authenticates candidate, employer, and admin with refresh rotation', async () => {
    const candLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'jane@test.demo',
      password: 'Password123',
      rememberMe: true,
    });
    expect(candLogin.status).toBe(200);
    candidateToken = candLogin.body.data.accessToken;
    const refreshToken = candLogin.body.data.refreshToken;

    const refreshRes = await request(app).post('/api/v1/auth/refresh').send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@test.demo',
      password: 'Admin@123',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;
  });

  it('Enforces company verification before publishing jobs', async () => {
    const empReg = await request(app).post('/api/v1/auth/register/employer').send({
      fullName: 'Bob Recruiter',
      email: 'bob@company.demo',
      password: 'Password123',
      designation: 'HR Lead',
      companyName: 'TestTech Corp',
      industry: 'Information Technology',
      companySize: '50-200',
      headquarters: 'Austin, TX',
      description: 'Innovative software engineering organization.',
    });
    expect(empReg.status).toBe(201);
    companyId = empReg.body.data.company.id;

    const empLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@company.demo',
      password: 'Password123',
    });
    employerToken = empLogin.body.data.accessToken;

    // Unverified employer cannot publish
    const failPublish = await request(app)
      .post('/api/v1/employers/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        title: 'Backend Engineer',
        categoryId,
        description: 'Build APIs with Node.js and TypeScript.',
        requiredSkills: ['Node.js', 'TypeScript'],
        location: 'Remote',
        applicationDeadline: new Date(Date.now() + 10 * 86400000).toISOString(),
        status: 'published',
      });
    expect(failPublish.status).toBe(403);

    // Admin approves company
    const verifyRes = await request(app)
      .patch(`/api/v1/admin/companies/${companyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'approved' });
    expect(verifyRes.status).toBe(200);

    // Now employer can publish
    const okPublish = await request(app)
      .post('/api/v1/employers/jobs')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        title: 'Backend Engineer',
        categoryId,
        description: 'Build APIs with Node.js and TypeScript.',
        requiredSkills: ['Node.js', 'TypeScript'],
        location: 'Remote',
        applicationDeadline: new Date(Date.now() + 10 * 86400000).toISOString(),
        status: 'published',
      });
    expect(okPublish.status).toBe(201);
    jobId = okPublish.body.data._id;
  });

  it('Prevents duplicate applications and supports pipeline movement', async () => {
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${candidateToken}`);
    const candUserId = meRes.body.data.user._id;

    const resume = await Resume.create({
      candidateId: candUserId,
      fileName: 'test.pdf',
      originalName: 'test.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
      storagePath: 'uploads/resumes/test.pdf',
      extractedText: 'Node.js TypeScript developer with 3 years experience.',
    });
    resumeId = resume._id.toString();

    const apply1 = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ jobId, resumeId, coverLetter: 'Excited to apply!' });
    expect(apply1.status).toBe(201);
    applicationId = apply1.body.data._id;

    // Duplicate application prevented
    const apply2 = await request(app)
      .post('/api/v1/applications')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ jobId, resumeId });
    expect(apply2.status).toBe(409);

    // Move pipeline stage
    const moveRes = await request(app)
      .patch(`/api/v1/recruitment/applications/${applicationId}/stage`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ pipelineStage: 'shortlisted', remarks: 'Strong Node.js fit' });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.status).toBe('shortlisted');

    // Candidate cannot read internal recruiter notes
    const noteForbidden = await request(app)
      .get(`/api/v1/recruitment/applications/${applicationId}/notes`)
      .set('Authorization', `Bearer ${candidateToken}`);
    expect(noteForbidden.status).toBe(403);
  });

  it('Prevents overlapping interview schedules for the same interviewer', async () => {
    const ivDate = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    const iv1 = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        applicationId,
        interviewType: 'technical',
        interviewMode: 'online',
        interviewDate: ivDate,
        startTime: '14:00',
        endTime: '15:00',
      });
    expect(iv1.status).toBe(201);

    const ivOverlap = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        applicationId,
        interviewType: 'hr',
        interviewMode: 'online',
        interviewDate: ivDate,
        startTime: '14:30',
        endTime: '15:30',
      });
    expect(ivOverlap.status).toBe(409);

    // Past interview schedule prevented
    const ivPast = await request(app)
      .post('/api/v1/interviews')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        applicationId,
        interviewType: 'hr',
        interviewMode: 'online',
        interviewDate: '2020-01-10',
        startTime: '10:00',
        endTime: '11:00',
      });
    expect(ivPast.status).toBe(400);
  });

  it('Runs assessment attempt, evaluates objective answers, and prevents duplicate submission', async () => {
    const q = await Question.create({
      createdBy: new mongoose.Types.ObjectId(),
      category: 'technical_skills',
      questionType: 'single_choice',
      difficulty: 'easy',
      prompt: 'What does REST stand for?',
      options: [
        { id: 'a', text: 'Representational State Transfer' },
        { id: 'b', text: 'Random Execution State' },
      ],
      correctAnswers: ['a'],
      marks: 5,
    });
    const assessment = await Assessment.create({
      title: 'Backend Basics',
      category: 'technical_skills',
      createdBy: new mongoose.Types.ObjectId(),
      durationMinutes: 15,
      passingPercentage: 60,
      questionIds: [q._id],
    });

    const startRes = await request(app)
      .post(`/api/v1/assessments/${assessment._id}/start`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({});
    expect(startRes.status).toBe(201);
    // Correct answers must NOT be exposed before submission
    expect(startRes.body.data.questions[0].correctAnswers).toBeUndefined();

    const attemptId = startRes.body.data.attemptId;
    const submitRes = await request(app)
      .post(`/api/v1/assessments/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ answers: [{ questionId: q._id.toString(), selectedOptions: ['a'] }] });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.percentage).toBe(100);
    expect(submitRes.body.data.passed).toBe(true);

    // Duplicate submission prevented
    const dupSubmit = await request(app)
      .post(`/api/v1/assessments/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ answers: [] });
    expect(dupSubmit.status).toBe(400);
  });

  it('Enforces cross-organization isolation and completes offer workflow', async () => {
    // Create second employer
    await request(app).post('/api/v1/auth/register/employer').send({
      fullName: 'Other Recruiter',
      email: 'other@compb.demo',
      password: 'Password123',
      designation: 'Recruiter',
      companyName: 'Company B',
      industry: 'Healthcare',
      companySize: '10-50',
      headquarters: 'Boston, MA',
      description: 'Healthcare technology organization.',
    });
    const empBLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'other@compb.demo',
      password: 'Password123',
    });
    const empBToken = empBLogin.body.data.accessToken;

    // Employer B cannot download candidate resume since candidate did not apply to Company B
    const resumeForbidden = await request(app)
      .get(`/api/v1/resumes/${resumeId}/download`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(resumeForbidden.status).toBe(403);

    // Employer A issues offer
    const offerRes = await request(app)
      .post('/api/v1/offers')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        applicationId,
        designation: 'Backend Engineer',
        salaryPackage: { amount: 110000, currency: 'USD', period: 'annual' },
        joiningDate: new Date(Date.now() + 20 * 86400000).toISOString(),
        employmentType: 'Full Time',
        workLocation: 'Remote',
        offerValidityDate: new Date(Date.now() + 10 * 86400000).toISOString(),
        termsAndConditions: 'Standard terms.',
      });
    expect(offerRes.status).toBe(201);
    const offerId = offerRes.body.data._id;

    // Employer B cannot download Employer A's offer PDF
    const offerForbidden = await request(app)
      .get(`/api/v1/offers/${offerId}/pdf`)
      .set('Authorization', `Bearer ${empBToken}`);
    expect(offerForbidden.status).toBe(403);

    // Candidate accepts offer and application status updates
    const acceptRes = await request(app)
      .patch(`/api/v1/offers/${offerId}/respond`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ decision: 'accepted' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.status).toBe('accepted');

    // Candidate downloads PDF offer letter
    const pdfRes = await request(app)
      .get(`/api/v1/offers/${offerId}/pdf`)
      .set('Authorization', `Bearer ${candidateToken}`);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });
});
