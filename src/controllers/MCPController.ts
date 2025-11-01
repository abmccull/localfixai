import { Request, Response, NextFunction } from 'express';
import { FindProsService } from '../services/mcp/FindProsService';
import { FetchTimeslotsService } from '../services/mcp/FetchTimeslotsService';
import { CaptureLeadService } from '../services/mcp/CaptureLeadService';
import { CreateAppointmentService } from '../services/mcp/CreateAppointmentService';
import { logger } from '../utils/logger';
import { LocalFixError } from '../types';

export class MCPController {
  private findProsService: FindProsService;
  private fetchTimeslotsService: FetchTimeslotsService;
  private captureLeadService: CaptureLeadService;
  private createAppointmentService: CreateAppointmentService;

  constructor() {
    this.findProsService = new FindProsService();
    this.fetchTimeslotsService = new FetchTimeslotsService();
    this.captureLeadService = new CaptureLeadService();
    this.createAppointmentService = new CreateAppointmentService();
  }

  /**
   * GET /api/v1/tools/find_pros
   * Find top 2 vetted providers by category and ZIP
   */
  async findPros(req: Request, res: Response, next: NextFunction) {
    try {
      const { category, zip } = req.query;

      if (!category || !zip) {
        return res.status(400).json({
          error: 'Missing required parameters: category and zip',
        });
      }

      const result = await this.findProsService.execute({
        category: category as string,
        zip: zip as string,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/tools/fetch_timeslots
   * Fetch available time slots for a provider
   */
  async fetchTimeslots(req: Request, res: Response, next: NextFunction) {
    try {
      const { providerId, startDate, days, visitType, zip } = req.query;

      if (!providerId || !startDate || !days || !visitType || !zip) {
        return res.status(400).json({
          error:
            'Missing required parameters: providerId, startDate, days, visitType, zip',
        });
      }

      const result = await this.fetchTimeslotsService.execute({
        providerId: providerId as string,
        startDate: startDate as string,
        days: parseInt(days as string, 10),
        visitType: visitType as 'OnSite' | 'Virtual',
        zip: zip as string,
      });

      return res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/leads/capture
   * Capture lead information and create soft hold
   */
  async captureLead(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        userName,
        userEmail,
        userPhone,
        category,
        zip,
        projectSummary,
        consent,
        selectedProviderId,
      } = req.body;

      const result = await this.captureLeadService.execute({
        userName,
        userEmail,
        userPhone,
        category,
        zip,
        projectSummary,
        consent,
        selectedProviderId,
      });

      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/appointments/create
   * Create appointment and convert soft hold to hard booking
   */
  async createAppointment(req: Request, res: Response, next: NextFunction) {
    try {
      const { leadId, slotId, visitType, address, sourceSelection } = req.body;

      const result = await this.createAppointmentService.execute({
        leadId,
        slotId,
        visitType,
        address,
        sourceSelection,
      });

      return res.status(201).json({
        success: true,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/appointments/:id/confirm
   * Provider confirms appointment (meets SLA)
   */
  async confirmAppointment(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;

      // This would be called by provider dashboard
      // For now, just a placeholder
      return res.status(200).json({
        success: true,
        message: 'Appointment confirmed',
        appointmentId: id,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/health
   * Health check endpoint
   */
  async healthCheck(req: Request, res: Response) {
    return res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  }
}
