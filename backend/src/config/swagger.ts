import swaggerJsdoc from 'swagger-jsdoc';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'TalentSphere AI — Job Portal & Recruitment Management API',
      version: '1.0.0',
      description:
        'RESTful API v1 for Job Seekers, Employers/Recruiters, Super Admins, and AI Microservice orchestration.',
    },
    servers: [{ url: '/api/v1', description: 'API v1 Base' }],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [{ bearerAuth: [] }],
    paths: {
      '/health': {
        get: { summary: 'System health check (Backend, MongoDB, AI Service)', responses: { '200': { description: 'OK' } } },
      },
      '/auth/login': {
        post: {
          summary: 'Authenticate user and issue JWT + Refresh Token',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['email', 'password'],
                  properties: {
                    email: { type: 'string', example: 'candidate@jobportal.demo' },
                    password: { type: 'string', example: 'Candidate@123' },
                    rememberMe: { type: 'boolean', example: true },
                  },
                },
              },
            },
          },
          responses: { '200': { description: 'Login successful' }, '401': { description: 'Invalid credentials' } },
        },
      },
      '/jobs': {
        get: { summary: 'Search and filter published job vacancies (paginated 10/page)', responses: { '200': { description: 'Jobs list' } } },
      },
      '/recommendations': {
        get: { summary: 'Get AI-matched job recommendations for logged-in candidate', responses: { '200': { description: 'Recommendations' } } },
      },
    },
  },
  apis: [],
};

export const swaggerSpec = swaggerJsdoc(options);
