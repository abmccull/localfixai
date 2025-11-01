import { Request, Response, NextFunction } from 'express';
import billingService from '../services/billingService';
import logger from '../utils/logger';

export class BillingController {
  async getInvoices(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const { page = 1, limit = 20 } = req.query;

      const invoices = await billingService.getInvoices(
        providerId,
        {
          page: Number(page),
          limit: Number(limit),
        }
      );

      res.status(200).json({
        status: 'success',
        data: invoices,
      });
    } catch (error) {
      next(error);
    }
  }

  async getInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const invoice = await billingService.getInvoiceById(id, providerId!);

      res.status(200).json({
        status: 'success',
        data: invoice,
      });
    } catch (error) {
      next(error);
    }
  }

  async downloadInvoice(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const pdfBuffer = await billingService.downloadInvoice(id, providerId!);

      logger.info('Invoice downloaded', { invoiceId: id, userId: req.user?.userId });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="invoice-${id}.pdf"`);
      res.send(pdfBuffer);
    } catch (error) {
      next(error);
    }
  }

  async getPaymentMethods(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const paymentMethods = await billingService.getPaymentMethods(providerId);

      res.status(200).json({
        status: 'success',
        data: paymentMethods,
      });
    } catch (error) {
      next(error);
    }
  }

  async addPaymentMethod(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const { paymentMethodId } = req.body;

      const result = await billingService.addPaymentMethod(providerId, paymentMethodId);

      logger.info('Payment method added', { providerId, userId: req.user?.userId });

      res.status(201).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async updatePaymentMethod(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      await billingService.setDefaultPaymentMethod(providerId!, id);

      logger.info('Default payment method updated', { providerId, paymentMethodId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        message: 'Default payment method updated',
      });
    } catch (error) {
      next(error);
    }
  }

  async deletePaymentMethod(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      await billingService.deletePaymentMethod(providerId!, id);

      logger.info('Payment method deleted', { providerId, paymentMethodId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        message: 'Payment method deleted',
      });
    } catch (error) {
      next(error);
    }
  }

  async getCredits(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const credits = await billingService.getCredits(providerId);

      res.status(200).json({
        status: 'success',
        data: credits,
      });
    } catch (error) {
      next(error);
    }
  }

  async requestCredit(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const { leadId, amount, reason } = req.body;

      const credit = await billingService.requestCredit(providerId, leadId, amount, reason);

      logger.info('Credit requested', { providerId, leadId, amount, userId: req.user?.userId });

      res.status(201).json({
        status: 'success',
        data: credit,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new BillingController();
