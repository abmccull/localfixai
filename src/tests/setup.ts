// Jest setup file for tests

// Mock environment variables for tests
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'localfix_test';
process.env.DB_USER = 'test_user';
process.env.DB_PASSWORD = 'test_password';
process.env.REDIS_HOST = 'localhost';
process.env.REDIS_PORT = '6379';
process.env.OPENAI_API_KEY = 'sk-test-key';
process.env.GOOGLE_PLACES_API_KEY = 'test-places-key';
process.env.GOOGLE_CALENDAR_CLIENT_ID = 'test-client-id';
process.env.GOOGLE_CALENDAR_CLIENT_SECRET = 'test-client-secret';
process.env.GOOGLE_CALENDAR_REDIRECT_URI = 'http://localhost:3000/auth/callback';
process.env.STRIPE_SECRET_KEY = 'sk_test_key';
process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_key';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
process.env.AWS_REGION = 'us-west-2';
process.env.AWS_S3_BUCKET = 'test-bucket';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.SENDGRID_API_KEY = 'test-sendgrid-key';
process.env.TWILIO_ACCOUNT_SID = 'test-twilio-sid';
process.env.TWILIO_AUTH_TOKEN = 'test-twilio-token';
process.env.TWILIO_FROM_PHONE = '+1234567890';

// Set test timeout
jest.setTimeout(10000);

// Global test hooks
beforeAll(() => {
  console.log('Starting test suite...');
});

afterAll(() => {
  console.log('Test suite completed');
});
