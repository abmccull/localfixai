import { Router } from 'express';
import billingController from '../controllers/billingController';
import { authenticateToken } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Invoice routes
router.get('/invoices', billingController.getInvoices.bind(billingController));
router.get('/invoices/:id', billingController.getInvoice.bind(billingController));
router.get('/invoices/:id/download', billingController.downloadInvoice.bind(billingController));

// Payment method routes
router.get('/payment-methods', billingController.getPaymentMethods.bind(billingController));
router.post('/payment-methods', billingController.addPaymentMethod.bind(billingController));
router.put('/payment-methods/:id', billingController.updatePaymentMethod.bind(billingController));
router.delete('/payment-methods/:id', billingController.deletePaymentMethod.bind(billingController));

// Credit/dispute routes
router.get('/credits', billingController.getCredits.bind(billingController));
router.post('/credits', billingController.requestCredit.bind(billingController));

export default router;
