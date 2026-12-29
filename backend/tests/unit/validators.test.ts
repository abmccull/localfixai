import { validateSchema, loginSchema, registerSchema, leadCaptureSchema } from '../../src/utils/validators';

describe('Validation Schemas', () => {
  describe('Login Schema', () => {
    it('should validate correct login data', () => {
      const data = {
        email: 'test@example.com',
        password: 'Password123!',
      };

      expect(() => validateSchema(loginSchema, data)).not.toThrow();
    });

    it('should reject invalid email', () => {
      const data = {
        email: 'invalid-email',
        password: 'Password123!',
      };

      expect(() => validateSchema(loginSchema, data)).toThrow();
    });

    it('should reject short password', () => {
      const data = {
        email: 'test@example.com',
        password: 'short',
      };

      expect(() => validateSchema(loginSchema, data)).toThrow();
    });

    it('should reject missing fields', () => {
      const data = {
        email: 'test@example.com',
      };

      expect(() => validateSchema(loginSchema, data)).toThrow();
    });
  });

  describe('Register Schema', () => {
    it('should validate correct registration data', () => {
      const data = {
        email: 'test@example.com',
        password: 'Password123!',
        role: 'Owner',
      };

      expect(() => validateSchema(registerSchema, data)).not.toThrow();
    });

    it('should reject weak password', () => {
      const data = {
        email: 'test@example.com',
        password: 'password',
        role: 'Owner',
      };

      expect(() => validateSchema(registerSchema, data)).toThrow();
    });

    it('should reject invalid role', () => {
      const data = {
        email: 'test@example.com',
        password: 'Password123!',
        role: 'InvalidRole',
      };

      expect(() => validateSchema(registerSchema, data)).toThrow();
    });

    it('should reject Admin self-registration', () => {
      const data = {
        email: 'test@example.com',
        password: 'Password123!',
        role: 'Admin',
      };

      expect(() => validateSchema(registerSchema, data)).toThrow();
    });

    it('should accept valid roles', () => {
      const roles = ['Owner', 'Dispatcher', 'Tech'];

      roles.forEach((role) => {
        const data = {
          email: 'test@example.com',
          password: 'Password123!',
          role,
        };

        expect(() => validateSchema(registerSchema, data)).not.toThrow();
      });
    });
  });

  describe('Lead Capture Schema', () => {
    it('should validate correct lead data', () => {
      const data = {
        category: 'plumbing',
        zip: '84101',
        user_name: 'John Doe',
        user_email: 'john@example.com',
        user_phone: '+18015551234',
        project_summary: 'Need to fix leaking pipe',
      };

      expect(() => validateSchema(leadCaptureSchema, data)).not.toThrow();
    });

    it('should reject invalid ZIP code', () => {
      const data = {
        category: 'plumbing',
        zip: '123',
      };

      expect(() => validateSchema(leadCaptureSchema, data)).toThrow();
    });

    it('should accept minimal required fields', () => {
      const data = {
        category: 'electrical',
        zip: '84105',
      };

      expect(() => validateSchema(leadCaptureSchema, data)).not.toThrow();
    });

    it('should reject invalid email format', () => {
      const data = {
        category: 'plumbing',
        zip: '84101',
        user_email: 'invalid-email',
      };

      expect(() => validateSchema(leadCaptureSchema, data)).toThrow();
    });

    it('should accept valid phone number formats', () => {
      const validPhones = ['+18015551234', '+1234567890', '1234567890'];

      validPhones.forEach((phone) => {
        const data = {
          category: 'plumbing',
          zip: '84101',
          user_phone: phone,
        };

        expect(() => validateSchema(leadCaptureSchema, data)).not.toThrow();
      });
    });
  });
});
