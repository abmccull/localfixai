import { Router } from 'express';
import authRoutes from './authRoutes';
import providerRoutes from './providerRoutes';
import leadRoutes from './leadRoutes';
import appointmentRoutes from './appointmentRoutes';
import userRoutes from './userRoutes';
import analyticsRoutes from './analytics';
import billingRoutes from './billingRoutes';
import eventRoutes from './events';

const router = Router();

// API version prefix
const API_VERSION = process.env.API_VERSION || 'v1';

// Health check
router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    version: API_VERSION,
  });
});

// Mount routes
router.use('/auth', authRoutes);
router.use('/providers', providerRoutes);
router.use('/leads', leadRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/users', userRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/billing', billingRoutes);
router.use('/ingest', eventRoutes);

// API info
router.get('/', (_req, res) => {
  res.status(200).json({
    name: 'LocalFix.ai API',
    version: API_VERSION,
    description: 'Backend API for LocalFix.ai service provider platform',
    endpoints: {
      health: '/health',
      auth: '/auth',
      providers: '/providers',
      leads: '/leads',
      appointments: '/appointments',
      users: '/users',
      analytics: '/analytics',
      billing: '/billing',
      ingest: '/ingest',
    },
  });
});

export default router;
