import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../app';
import {
  User,
  CandidateProfile,
  JobCategory,
  Skill,
  Job,
  Assessment,
  ContactEnquiry,
} from '../models';

let mongod: MongoMemoryServer;
const app = createApp();

describe('Super Admin CRM Integration Tests', () => {
  let adminToken = '';
  let adminId = '';
  let candToken = '';
  let candId = '';
  let companyId = '';
  let categoryId = '';
  let skillId = '';

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());

    const adminPass = await bcrypt.hash('Admin@123', 10);
    const admin = await User.create({
      fullName: 'Root Super Admin',
      email: 'rootadmin@test.demo',
      passwordHash: adminPass,
      role: 'super_admin',
      status: 'active',
      isEmailVerified: true,
    });
    adminId = admin._id.toString();

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'rootadmin@test.demo',
      password: 'Admin@123',
    });
    adminToken = adminLogin.body.data.accessToken;

    const candReg = await request(app).post('/api/v1/auth/register/job-seeker').send({
      fullName: 'Alice Seeker',
      email: 'alice@test.demo',
      password: 'Password123',
      currentLocation: 'Austin, TX',
    });
    candId = candReg.body.data.user.id;
    const candLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@test.demo',
      password: 'Password123',
    });
    candToken = candLogin.body.data.accessToken;

    const empReg = await request(app).post('/api/v1/auth/register/employer').send({
      fullName: 'Charlie Employer',
      email: 'charlie@corp.demo',
      password: 'Password123',
      designation: 'VP Talent',
      companyName: 'AlphaTech Solutions',
      industry: 'Information Technology',
      companySize: '50-200',
      headquarters: 'New York, NY',
      description: 'Enterprise software firm.',
    });
    companyId = empReg.body.data.company.id;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongod.stop();
  });

  it('Blocks non-admin users from Admin CRM endpoints (403)', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${candToken}`);
    expect(res.status).toBe(403);
  });

  it('Returns complete 17 KPIs, charts, and recent activity on Admin Dashboard', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.kpis.totalUsers).toBeGreaterThanOrEqual(3);
    expect(res.body.data.kpis.pendingCompanyApprovals).toBe(1);
    expect(res.body.data.charts).toBeDefined();
    expect(res.body.data.recentActivity.recentCandidates.length).toBeGreaterThanOrEqual(1);
  });

  it('Protects last active Super Admin and never exposes passwordHash in user list', async () => {
    const listRes = await request(app)
      .get('/api/v1/admin/users?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].passwordHash).toBeUndefined();

    const suspendSelf = await request(app)
      .patch(`/api/v1/admin/users/${adminId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'suspended' });
    expect(suspendSelf.status).toBe(400);
  });

  it('Retrieves enriched Job Seeker list and 10-tab candidate detail', async () => {
    await CandidateProfile.updateOne({ userId: candId }, { technicalSkills: ['React', 'TypeScript'] });

    const listRes = await request(app)
      .get('/api/v1/admin/job-seekers?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].primarySkills).toContain('React');

    const detailRes = await request(app)
      .get(`/api/v1/admin/job-seekers/${candId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.profile.technicalSkills).toContain('React');
    expect(Array.isArray(detailRes.body.data.applications)).toBe(true);
    expect(Array.isArray(detailRes.body.data.assessmentResults)).toBe(true);
  });

  it('Requires reason on company rejection and records verificationHistory', async () => {
    const failReject = await request(app)
      .patch(`/api/v1/admin/companies/${companyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'rejected' });
    expect(failReject.status).toBe(400);

    const okApprove = await request(app)
      .patch(`/api/v1/admin/companies/${companyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: 'approved', reason: 'Verified registration docs' });
    expect(okApprove.status).toBe(200);
    expect(okApprove.body.data.verificationHistory.length).toBe(1);
    expect(okApprove.body.data.verificationHistory[0].updatedStatus).toBe('approved');
  });

  it('Validates category & skill duplicates and prevents deleting in-use records', async () => {
    const catRes = await request(app)
      .post('/api/v1/admin/job-categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Cloud Architecture' });
    expect(catRes.status).toBe(201);
    categoryId = catRes.body.data._id;

    const dupCat = await request(app)
      .post('/api/v1/admin/job-categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Cloud Architecture' });
    expect(dupCat.status).toBe(409);

    const skillRes = await request(app)
      .post('/api/v1/admin/skills')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Kubernetes', category: 'Technical', type: 'technical' });
    expect(skillRes.status).toBe(201);
    skillId = skillRes.body.data._id;

    // Create a job using this category and skill
    await Job.create({
      title: 'Cloud Architect',
      slug: 'cloud-architect-test',
      categoryId,
      companyId,
      postedBy: adminId,
      description: 'Design cloud systems.',
      requiredSkills: ['Kubernetes'],
      location: 'Remote',
      applicationDeadline: new Date(Date.now() + 15 * 86400000),
      status: 'published',
    });

    const delCat = await request(app)
      .delete(`/api/v1/admin/job-categories/${categoryId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delCat.status).toBe(400);

    const delSkill = await request(app)
      .delete(`/api/v1/admin/skills/${skillId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delSkill.status).toBe(400);
  });

  it('Prevents publishing empty assessment and tracks enquiry notesHistory', async () => {
    const emptyAssess = await Assessment.create({
      title: 'Empty Test',
      category: 'technical_skills',
      createdBy: adminId,
      durationMinutes: 20,
      isPublished: false,
      questionIds: [],
    });
    const pubRes = await request(app)
      .patch(`/api/v1/admin/assessments/${emptyAssess._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isPublished: true });
    expect(pubRes.status).toBe(400);

    const enq = await ContactEnquiry.create({
      name: 'Visitor',
      email: 'visitor@test.demo',
      subject: 'Partnership',
      message: 'Interested in enterprise plan.',
    });
    const updEnq = await request(app)
      .patch(`/api/v1/admin/enquiries/${enq._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'in_progress', adminNotes: 'Called visitor', nextAction: 'Send proposal' });
    expect(updEnq.status).toBe(200);
    expect(updEnq.body.data.notesHistory.length).toBe(1);
    expect(updEnq.body.data.notesHistory[0].updatedStatus).toBe('in_progress');
  });
});
