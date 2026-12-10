// OpenAPI 3 description of the API. Served at /api/docs (Swagger UI) and /api/docs.json.

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
});

const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } };

const listQueryParams = [
  { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
  { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 10 } },
  { name: 'search', in: 'query', description: 'Search in title and description', schema: { type: 'string' } },
  { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/Status' } },
  { name: 'category', in: 'query', schema: { $ref: '#/components/schemas/Category' } },
  { name: 'priority', in: 'query', schema: { $ref: '#/components/schemas/Priority' } },
  {
    name: 'sortBy',
    in: 'query',
    schema: { type: 'string', enum: ['createdAt', 'updatedAt', 'title', 'priority', 'status', 'category'], default: 'createdAt' },
  },
  { name: 'order', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
];

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Service Request Management System API',
    version: '1.0.0',
    description:
      'REST API for creating and managing service requests. Authenticate with POST /api/auth/login, ' +
      'then click "Authorize" and paste the token.\n\n' +
      'Status rules: PENDING → IN_PROGRESS | CANCELLED, IN_PROGRESS → RESOLVED | CANCELLED. RESOLVED and CANCELLED are final.',
  },
  servers: [{ url: '/' }],
  tags: [{ name: 'Auth' }, { name: 'Requests' }, { name: 'Attachments' }, { name: 'Users (admin)' }, { name: 'Health' }],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Role: { type: 'string', enum: ['USER', 'ADMIN'] },
      Status: { type: 'string', enum: ['PENDING', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED'] },
      Category: { type: 'string', enum: ['TECHNICAL', 'BILLING', 'ACCOUNT', 'OTHER'] },
      Priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { $ref: '#/components/schemas/Role' },
          isActive: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      AuthResponse: {
        type: 'object',
        properties: { user: { $ref: '#/components/schemas/User' }, token: { type: 'string' } },
      },
      ServiceRequest: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          title: { type: 'string' },
          description: { type: 'string' },
          category: { $ref: '#/components/schemas/Category' },
          priority: { $ref: '#/components/schemas/Priority' },
          status: { $ref: '#/components/schemas/Status' },
          ownerId: { type: 'string', format: 'uuid' },
          owner: {
            type: 'object',
            properties: { id: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' } },
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CreateRequest: {
        type: 'object',
        required: ['title', 'description', 'category'],
        properties: {
          title: { type: 'string', minLength: 3, maxLength: 150, example: 'Cannot log in to billing portal' },
          description: { type: 'string', minLength: 10, maxLength: 5000, example: 'I get an error 500 after entering my password.' },
          category: { $ref: '#/components/schemas/Category' },
          priority: { $ref: '#/components/schemas/Priority' },
        },
      },
      UpdateRequest: {
        type: 'object',
        description: 'Any subset of the editable fields (at least one).',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          category: { $ref: '#/components/schemas/Category' },
          priority: { $ref: '#/components/schemas/Priority' },
        },
      },
      PageMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer' },
          limit: { type: 'integer' },
          total: { type: 'integer' },
          totalPages: { type: 'integer' },
          hasNextPage: { type: 'boolean' },
          hasPrevPage: { type: 'boolean' },
        },
      },
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            properties: {
              code: { type: 'string', example: 'VALIDATION_ERROR' },
              message: { type: 'string' },
              details: {
                type: 'array',
                items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: { tags: ['Health'], summary: 'Health check', responses: { 200: { description: 'OK' } } },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new USER account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                  name: { type: 'string', example: 'Nimal Perera' },
                  email: { type: 'string', example: 'nimal@example.com' },
                  password: { type: 'string', description: 'Min 8 chars, at least one letter and one number', example: 'Password123' },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Created', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } },
          400: errorResponse('Validation error'),
          409: errorResponse('Email already registered'),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in and receive a JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string', example: 'admin@visionroot.lk' }, password: { type: 'string', example: 'Admin@12345' } },
              },
            },
          },
        },
        responses: {
          200: { description: 'OK', content: { 'application/json': { schema: { $ref: '#/components/schemas/AuthResponse' } } } },
          400: errorResponse('Validation error'),
          401: errorResponse('Invalid email or password'),
          403: errorResponse('Account disabled'),
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Log out (revokes the current token)',
        security: [{ bearerAuth: [] }],
        responses: { 204: { description: 'Logged out' }, 401: errorResponse('Not authenticated') },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Current user profile',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' }, 401: errorResponse('Not authenticated') },
      },
    },
    '/api/requests': {
      get: {
        tags: ['Requests'],
        summary: 'List requests (USER: own only, ADMIN: all) with search, filters, sorting and pagination',
        security: [{ bearerAuth: [] }],
        parameters: listQueryParams,
        responses: {
          200: {
            description: 'OK',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: { type: 'array', items: { $ref: '#/components/schemas/ServiceRequest' } },
                    meta: { $ref: '#/components/schemas/PageMeta' },
                  },
                },
              },
            },
          },
          400: errorResponse('Invalid query'),
          401: errorResponse('Not authenticated'),
        },
      },
      post: {
        tags: ['Requests'],
        summary: 'Create a request (starts as PENDING)',
        security: [{ bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateRequest' } } } },
        responses: { 201: { description: 'Created' }, 400: errorResponse('Validation error'), 401: errorResponse('Not authenticated') },
      },
    },
    '/api/requests/stats': {
      get: {
        tags: ['Requests'],
        summary: 'Counts per status, category and priority for dashboards (USER: own, ADMIN: all)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'OK' }, 401: errorResponse('Not authenticated') },
      },
    },
    '/api/requests/{id}': {
      get: {
        tags: ['Requests'],
        summary: 'Get one request with its status history',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: { 200: { description: 'OK' }, 401: errorResponse('Not authenticated'), 404: errorResponse('Not found / not yours') },
      },
      put: {
        tags: ['Requests'],
        summary: 'Edit own PENDING request',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateRequest' } } } },
        responses: {
          200: { description: 'Updated' },
          400: errorResponse('Validation error'),
          403: errorResponse('Not the owner'),
          404: errorResponse('Not found'),
          409: errorResponse('Request is not PENDING'),
        },
      },
      patch: {
        tags: ['Requests'],
        summary: 'Edit own PENDING request (same as PUT, partial)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateRequest' } } } },
        responses: { 200: { description: 'Updated' }, 409: errorResponse('Request is not PENDING') },
      },
      delete: {
        tags: ['Requests'],
        summary: 'Cancel a request (soft delete: status becomes CANCELLED, record kept for history)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: {
          200: { description: 'Cancelled' },
          403: errorResponse('USER may only cancel own PENDING request'),
          404: errorResponse('Not found'),
          409: errorResponse('Invalid status transition'),
        },
      },
    },
    '/api/requests/{id}/status': {
      patch: {
        tags: ['Requests'],
        summary: 'Change status (ADMIN: any valid transition, USER: only PENDING → CANCELLED on own)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['status'], properties: { status: { $ref: '#/components/schemas/Status' } } },
            },
          },
        },
        responses: {
          200: { description: 'Updated' },
          400: errorResponse('Validation error'),
          403: errorResponse('Role not allowed to make this transition'),
          404: errorResponse('Not found'),
          409: errorResponse('Invalid status transition'),
        },
      },
    },
    '/api/requests/{id}/attachments': {
      post: {
        tags: ['Attachments'],
        summary: 'Upload a file to a request (PNG, JPG, WEBP, PDF, TXT; max 5 MB; max 5 files; not on closed requests)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } },
            },
          },
        },
        responses: {
          201: { description: 'Uploaded' },
          400: errorResponse('No file / file type not allowed'),
          404: errorResponse('Request not found'),
          409: errorResponse('Request closed or attachment limit reached'),
          413: errorResponse('File too large'),
        },
      },
    },
    '/api/requests/{id}/attachments/{attachmentId}': {
      get: {
        tags: ['Attachments'],
        summary: 'Download an attachment',
        security: [{ bearerAuth: [] }],
        parameters: [idParam, { name: 'attachmentId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 200: { description: 'The file' }, 404: errorResponse('Not found') },
      },
      delete: {
        tags: ['Attachments'],
        summary: 'Delete an attachment (uploader or admin, request must be open)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam, { name: 'attachmentId', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        responses: { 204: { description: 'Deleted' }, 403: errorResponse('Not the uploader'), 404: errorResponse('Not found'), 409: errorResponse('Request closed') },
      },
    },
    '/api/users': {
      get: {
        tags: ['Users (admin)'],
        summary: 'List users (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 10 } },
          { name: 'search', in: 'query', description: 'Search name or email', schema: { type: 'string' } },
          { name: 'role', in: 'query', schema: { $ref: '#/components/schemas/Role' } },
        ],
        responses: { 200: { description: 'OK' }, 401: errorResponse('Not authenticated'), 403: errorResponse('Admins only') },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users (admin)'],
        summary: 'Get a user (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        responses: { 200: { description: 'OK' }, 403: errorResponse('Admins only'), 404: errorResponse('Not found') },
      },
      patch: {
        tags: ['Users (admin)'],
        summary: 'Change role or activate/deactivate a user (admin only, not yourself)',
        security: [{ bearerAuth: [] }],
        parameters: [idParam],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { role: { $ref: '#/components/schemas/Role' }, isActive: { type: 'boolean' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated' }, 400: errorResponse('Cannot change yourself'), 403: errorResponse('Admins only') },
      },
    },
  },
};
