import { Request, Response, NextFunction } from 'express';
import leadService from '../services/leadService';
import logger from '../utils/logger';

export class LeadController {
  async getLeads(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const { status, page = 1, limit = 20 } = req.query;

      const leads = await leadService.getLeadsByProvider(
        providerId,
        {
          status: status as string,
          page: Number(page),
          limit: Number(limit),
        }
      );

      res.status(200).json({
        status: 'success',
        data: leads,
      });
    } catch (error) {
      next(error);
    }
  }

  async getLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const lead = await leadService.getLeadById(id);

      // Ensure user can only access leads for their provider
      if (lead.selectedProvider !== providerId) {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized to access this lead',
        });
        return;
      }

      res.status(200).json({
        status: 'success',
        data: lead,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateLeadStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const providerId = req.user?.providerOrgId;

      const lead = await leadService.updateLeadStatus(id, status, providerId!);

      logger.info('Lead status updated', { leadId: id, status, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: lead,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const updateData = req.body;
      const providerId = req.user?.providerOrgId;

      const lead = await leadService.updateLead(id, updateData, providerId!);

      logger.info('Lead updated', { leadId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: lead,
      });
    } catch (error) {
      next(error);
    }
  }

  async declineLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      await leadService.declineLead(id, providerId!);

      logger.info('Lead declined', { leadId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        message: 'Lead declined successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  async getLeadNotes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const notes = await leadService.getLeadNotes(id, providerId!);

      res.status(200).json({
        status: 'success',
        data: notes,
      });
    } catch (error) {
      next(error);
    }
  }

  async addLeadNote(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { note } = req.body;
      const userId = req.user?.userId;
      const providerId = req.user?.providerOrgId;

      const newNote = await leadService.addLeadNote(id, note, userId!, providerId!);

      logger.info('Lead note added', { leadId: id, userId });

      res.status(201).json({
        status: 'success',
        data: newNote,
      });
    } catch (error) {
      next(error);
    }
  }

  async disputeLead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const providerId = req.user?.providerOrgId;

      const lead = await leadService.disputeLead(id, reason, providerId!);

      logger.info('Lead disputed', { leadId: id, reason, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: lead,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new LeadController();
