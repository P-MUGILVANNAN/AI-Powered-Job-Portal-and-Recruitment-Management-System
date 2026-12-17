import axios, { AxiosInstance } from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { logger } from '../config/logger';

class AIClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.AI_SERVICE_URL,
      timeout: 25000,
      headers: {
        'X-AI-Service-Secret': env.AI_SERVICE_SECRET,
      },
    });
  }

  async checkHealth(): Promise<{ status: string; modelsLoaded: boolean; details?: unknown }> {
    try {
      const res = await this.client.get('/health', { timeout: 5000 });
      return { status: 'healthy', modelsLoaded: Boolean(res.data?.models_loaded), details: res.data };
    } catch (error) {
      logger.warn('AI service health check failed', {
        message: error instanceof Error ? error.message : 'Unknown error',
      });
      return { status: 'unavailable', modelsLoaded: false };
    }
  }

  private handleAiError(error: unknown, operation: string): never {
    if (axios.isAxiosError(error)) {
      if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT' || !error.response) {
        throw new AppError(
          `AI microservice is currently unavailable for ${operation}. Core recruitment features remain operational.`,
          503,
          'AI_SERVICE_UNAVAILABLE'
        );
      }
      const detail = error.response.data?.detail || error.message;
      throw new AppError(`AI service error during ${operation}: ${detail}`, error.response.status, 'AI_SERVICE_ERROR');
    }
    throw new AppError(`Unexpected AI service failure during ${operation}`, 503, 'AI_SERVICE_ERROR');
  }

  async parseResumeFile(filePath: string, originalName: string): Promise<Record<string, unknown>> {
    try {
      const form = new FormData();
      form.append('file', fs.createReadStream(filePath), originalName);
      const res = await this.client.post('/api/v1/resume/parse', form, {
        headers: {
          ...form.getHeaders(),
          'X-AI-Service-Secret': env.AI_SERVICE_SECRET,
        },
        timeout: 30000,
      });
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'resume parsing');
    }
  }

  async analyzeResume(payload: {
    resume_text: string;
    mode: 'general' | 'job_specific';
    job_title?: string;
    job_description?: string;
    required_skills?: string[];
  }): Promise<Record<string, unknown>> {
    try {
      const res = await this.client.post('/api/v1/resume/analyze', payload);
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'resume analysis');
    }
  }

  async recommendJobs(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    try {
      const res = await this.client.post('/api/v1/jobs/recommend', payload);
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'job recommendation');
    }
  }

  async rankCandidates(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    try {
      const res = await this.client.post('/api/v1/candidates/rank', payload);
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'candidate ranking');
    }
  }

  async analyzeSkillGap(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    try {
      const res = await this.client.post('/api/v1/skills/gap-analysis', payload);
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'skill gap analysis');
    }
  }

  async extractSkills(text: string): Promise<Record<string, unknown>> {
    try {
      const res = await this.client.post('/api/v1/skills/extract', { text });
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'skill extraction');
    }
  }

  async careerRecommend(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    try {
      const res = await this.client.post('/api/v1/career/recommend', payload);
      return res.data;
    } catch (error) {
      this.handleAiError(error, 'career assistant');
    }
  }
}

export const aiClient = new AIClient();
