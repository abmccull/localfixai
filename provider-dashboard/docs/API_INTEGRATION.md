# LocalFix.ai Provider Dashboard - API Integration Guide

## Overview

This document provides a comprehensive guide to the API integration between the LocalFix.ai Provider Dashboard frontend and the backend API.

## Table of Contents

1. [Architecture](#architecture)
2. [Authentication](#authentication)
3. [API Endpoints](#api-endpoints)
4. [Frontend Services](#frontend-services)
5. [React Query Hooks](#react-query-hooks)
6. [Error Handling](#error-handling)
7. [Best Practices](#best-practices)
8. [Troubleshooting](#troubleshooting)

## Architecture

### Backend Structure

```
backend/
├── src/
│   ├── routes/          # API route definitions
│   ├── controllers/     # Request handlers
│   ├── services/        # Business logic
│   ├── middleware/      # Auth, validation, error handling
│   └── types/           # TypeScript type definitions
```

### Frontend Structure

```
provider-dashboard/
├── src/
│   ├── services/        # API client and service modules
│   ├── hooks/           # React Query hooks
│   ├── types/           # TypeScript type definitions
│   └── components/      # UI components
```

## Authentication

### Authentication Flow

1. **Login**: User submits credentials to `/auth/login`
2. **Token Storage**: Access token and refresh token stored in localStorage
3. **Request Interceptor**: Automatically adds Bearer token to all requests
4. **Auto-Refresh**: On 401 error, attempts token refresh via `/auth/refresh`
5. **Logout**: Clears tokens and redirects to login

### Implementation

```typescript
// services/api.ts handles authentication automatically
import { apiService } from '@/services';

// All requests include auth token automatically
const response = await apiService.get('/leads');
```

### Token Refresh

The API client automatically handles token refresh:

```typescript
// On 401 error:
// 1. Calls /auth/refresh with refresh token
// 2. Updates access token in localStorage
// 3. Retries original request
// 4. If refresh fails, redirects to /login
```

## API Endpoints

### Base URL

```
Development: http://localhost:3001/api
Production: https://api.localfix.ai/api
```

### Endpoint Structure

All endpoints follow RESTful conventions:

```
GET    /resource       - List resources
GET    /resource/:id   - Get single resource
POST   /resource       - Create resource
PUT    /resource/:id   - Update resource (full)
PATCH  /resource/:id   - Update resource (partial)
DELETE /resource/:id   - Delete resource
```

### Available Endpoints

#### Authentication (`/auth`)
- `POST /auth/login` - Login with credentials
- `POST /auth/register` - Register new user
- `POST /auth/refresh` - Refresh access token
- `GET /auth/me` - Get current user
- `GET /auth/oauth/initiate` - Start OAuth flow
- `GET /auth/oauth/callback` - OAuth callback

#### Providers (`/providers`)
- `GET /providers/:id` - Get provider details
- `PUT /providers/:id` - Update provider
- `GET /providers/:id/territories` - Get territories
- `PUT /providers/:id/territories` - Update territories
- `GET /providers/:id/documents` - List documents
- `POST /providers/:id/documents` - Upload document
- `DELETE /providers/:id/documents/:documentId` - Delete document

#### Leads (`/leads`)
- `GET /leads?status=&page=&limit=` - List leads
- `GET /leads/:id` - Get lead details
- `PUT /leads/:id/status` - Update lead status
- `DELETE /leads/:id` - Decline lead
- `GET /leads/:id/notes` - Get lead notes
- `POST /leads/:id/notes` - Add note
- `POST /leads/:id/dispute` - Dispute lead

#### Appointments (`/appointments`)
- `GET /appointments?startDate=&endDate=&status=` - List appointments
- `GET /appointments/:id` - Get appointment
- `PUT /appointments/:id` - Update appointment
- `PUT /appointments/:id/status` - Update status
- `POST /appointments/:id/technician` - Assign technician
- `POST /appointments/:id/notify` - Send notification
- `POST /appointments/:id/confirm` - Confirm appointment
- `POST /appointments/:id/cancel` - Cancel appointment
- `POST /appointments/:id/complete` - Complete appointment

#### Users (`/users`)
- `GET /users/me` - Get current user
- `PUT /users/me` - Update profile
- `PUT /users/me/password` - Change password
- `POST /users/me/2fa/setup` - Setup 2FA
- `POST /users/me/2fa/verify` - Verify 2FA
- `DELETE /users/me/2fa` - Disable 2FA
- `GET /users/me/preferences` - Get preferences
- `PUT /users/me/preferences` - Update preferences

#### Analytics (`/analytics`)
- `GET /analytics/dashboard?startDate=&endDate=` - Dashboard metrics
- `GET /analytics/leads?startDate=&endDate=` - Lead analytics
- `GET /analytics/revenue?startDate=&endDate=` - Revenue analytics
- `GET /analytics/performance?startDate=&endDate=` - Performance metrics
- `GET /analytics/export?format=csv|xlsx` - Export analytics

#### Billing (`/billing`)
- `GET /billing/invoices?page=&limit=` - List invoices
- `GET /billing/invoices/:id` - Get invoice
- `GET /billing/invoices/:id/download` - Download invoice PDF
- `GET /billing/payment-methods` - List payment methods
- `POST /billing/payment-methods` - Add payment method
- `PUT /billing/payment-methods/:id` - Set default
- `DELETE /billing/payment-methods/:id` - Remove payment method
- `GET /billing/credits` - List credits
- `POST /billing/credits` - Request credit

## Frontend Services

### Service Modules

Each resource has a dedicated service module:

```typescript
// services/leads.service.ts
export const leadsApi = {
  list: (params) => apiService.get('/leads', { params }),
  get: (id) => apiService.get(`/leads/${id}`),
  updateStatus: (id, status) => apiService.put(`/leads/${id}/status`, { status }),
  // ...
};
```

### Using Services

```typescript
import { leadsApi } from '@/services';

// List leads
const response = await leadsApi.list({ status: 'New', page: 1, limit: 20 });
const leads = response.data;

// Get single lead
const lead = await leadsApi.get('lead-id');

// Update status
await leadsApi.updateStatus('lead-id', 'Booked');
```

## React Query Hooks

### Available Hooks

Each resource has comprehensive hooks for data fetching and mutations:

#### Lead Hooks

```typescript
import {
  useLeads,          // List leads with pagination
  useLead,           // Get single lead
  useUpdateLeadStatus,  // Update status
  useDeclineLead,    // Decline lead
  useLeadNotes,      // Get notes
  useAddLeadNote,    // Add note
  useDisputeLead,    // Dispute lead
} from '@/hooks/useLeads';
```

#### Usage Example

```typescript
function LeadsPage() {
  // Fetch leads
  const { data, isLoading, error } = useLeads({ status: 'New' });

  // Mutation for updating status
  const updateStatus = useUpdateLeadStatus();

  const handleStatusChange = (leadId: string, newStatus: string) => {
    updateStatus.mutate(
      { id: leadId, status: newStatus },
      {
        onSuccess: () => {
          console.log('Status updated!');
        },
      }
    );
  };

  if (isLoading) return <Skeleton />;
  if (error) return <ErrorMessage error={error} />;

  return (
    <div>
      {data.data.map(lead => (
        <LeadCard
          key={lead.id}
          lead={lead}
          onStatusChange={handleStatusChange}
        />
      ))}
    </div>
  );
}
```

### Hook Features

All hooks include:

- **Automatic caching**: Data is cached and shared across components
- **Optimistic updates**: UI updates immediately before API response
- **Automatic refetching**: Stale data is refetched automatically
- **Error handling**: Errors are caught and displayed via toast
- **Loading states**: Easy access to loading states
- **Retry logic**: Failed requests are retried automatically (React Query default: 3 times)

### Cache Management

```typescript
// Hooks automatically invalidate related queries
updateLeadStatus.mutate({ id, status }, {
  onSuccess: () => {
    // Automatically invalidates:
    // - ['lead', id]
    // - ['leads']
  }
});
```

## Error Handling

### Backend Error Format

```typescript
interface ApiError {
  message: string;
  code?: string;
  field?: string;
}
```

### Frontend Error Handling

```typescript
// Automatic error formatting in api.ts
private formatError(error: AxiosError<ApiError>): ApiError {
  if (error.response?.data) {
    return error.response.data;
  }

  if (error.code === 'ECONNABORTED') {
    return { message: 'Request timeout. Please try again.' };
  }

  if (!error.response) {
    return { message: 'Network error. Please check your connection.' };
  }

  return { message: 'An unexpected error occurred.' };
}
```

### Error Display

Errors are automatically shown via toast notifications:

```typescript
const mutation = useUpdateLeadStatus();

mutation.mutate(
  { id, status },
  {
    onError: (error) => {
      // Toast is shown automatically
      // Custom error handling here if needed
    },
  }
);
```

## Best Practices

### 1. Use Hooks for Data Fetching

```typescript
// ✅ Good - Use hooks
const { data, isLoading } = useLeads();

// ❌ Bad - Direct API calls in components
useEffect(() => {
  leadsApi.list().then(setLeads);
}, []);
```

### 2. Leverage Optimistic Updates

```typescript
const updateStatus = useUpdateLeadStatus();

// Optimistic update already implemented in hook
// UI updates immediately, rolls back on error
updateStatus.mutate({ id, status });
```

### 3. Handle Loading States

```typescript
const { data, isLoading, error } = useLeads();

if (isLoading) return <LoadingSpinner />;
if (error) return <ErrorMessage error={error} />;
if (!data) return null;

return <LeadsList leads={data.data} />;
```

### 4. Use Query Keys Consistently

```typescript
// Query keys are defined in hooks
// Always use the same key structure
['leads', params]
['lead', id]
['lead', id, 'notes']
```

### 5. Invalidate Related Queries

```typescript
// When updating data, invalidate related queries
queryClient.invalidateQueries({ queryKey: ['leads'] });
queryClient.invalidateQueries({ queryKey: ['lead', id] });
```

## Troubleshooting

### Common Issues

#### 1. 401 Unauthorized

**Cause**: Token expired or invalid

**Solution**: Token refresh is automatic. If persists:
- Check token in localStorage
- Verify backend JWT_SECRET matches
- Check token expiry time

#### 2. CORS Errors

**Cause**: Backend CORS not configured

**Solution**: Add frontend URL to backend CORS_ORIGIN:
```env
CORS_ORIGIN=http://localhost:3000,https://app.localfix.ai
```

#### 3. Network Errors

**Cause**: Backend not running or wrong URL

**Solution**:
- Verify backend is running: `curl http://localhost:3001/api/health`
- Check NEXT_PUBLIC_API_URL in .env.local

#### 4. Type Errors

**Cause**: Types mismatch between frontend and backend

**Solution**:
- Ensure types are synchronized
- Check snake_case vs camelCase conversion
- Update type definitions in both projects

### Debug Mode

Enable request logging:

```typescript
// In api.ts, add logging interceptor
this.client.interceptors.request.use(config => {
  console.log('API Request:', config.method?.toUpperCase(), config.url);
  return config;
});

this.client.interceptors.response.use(
  response => {
    console.log('API Response:', response.status, response.config.url);
    return response;
  },
  error => {
    console.error('API Error:', error.response?.status, error.config?.url);
    return Promise.reject(error);
  }
);
```

### Testing API Integration

```bash
# Test backend health
curl http://localhost:3001/api/health

# Test authentication
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password"}'

# Test authenticated endpoint
curl http://localhost:3001/api/leads \
  -H "Authorization: Bearer YOUR_TOKEN"
```

## Environment Setup

### Frontend (.env.local)

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

### Backend (.env)

```env
PORT=3001
NODE_ENV=development
JWT_SECRET=your-secret-key
CORS_ORIGIN=http://localhost:3000
DATABASE_URL=postgresql://...
```

## Response Format

All API responses follow this format:

```typescript
// Success response
{
  status: 'success',
  data: { /* response data */ }
}

// Paginated response
{
  status: 'success',
  data: {
    data: [/* items */],
    total: 100,
    page: 1,
    pageSize: 20,
    totalPages: 5
  }
}

// Error response
{
  status: 'error',
  message: 'Error description',
  code: 'ERROR_CODE',
  field: 'fieldName'  // For validation errors
}
```

## Next Steps

1. **Review the implementation**: Check service files and hooks
2. **Run the backend**: `cd backend && npm run dev`
3. **Run the frontend**: `cd provider-dashboard && npm run dev`
4. **Test endpoints**: Use the examples above
5. **Monitor network tab**: Verify API calls in browser DevTools
6. **Check console**: Look for errors or warnings

## Support

For issues or questions:
- Check the Troubleshooting section above
- Review backend logs: `backend/logs/`
- Check browser console for frontend errors
- Verify environment variables are set correctly
