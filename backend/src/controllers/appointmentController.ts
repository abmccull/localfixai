import { Request, Response, NextFunction } from 'express';
import appointmentService from '../services/appointmentService';
import logger from '../utils/logger';

export class AppointmentController {
  async getAppointments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providerId = req.user?.providerOrgId;

      if (!providerId) {
        res.status(400).json({
          status: 'error',
          message: 'Provider ID not found',
        });
        return;
      }

      const { startDate, endDate, status } = req.query;

      const appointments = await appointmentService.getAppointmentsByProvider(
        providerId,
        {
          startDate: startDate as string,
          endDate: endDate as string,
          status: status as string,
        }
      );

      res.status(200).json({
        status: 'success',
        data: appointments,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAppointment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.getAppointmentById(id);

      // Ensure user can only access appointments for their provider
      if (appointment.provider_id !== providerId) {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized to access this appointment',
        });
        return;
      }

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateAppointment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const updateData = req.body;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.updateAppointment(id, updateData, providerId!);

      logger.info('Appointment updated', { appointmentId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateAppointmentStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { status } = req.body;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.updateAppointmentStatus(id, status, providerId!);

      logger.info('Appointment status updated', { appointmentId: id, status, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }

  async assignTechnician(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { techId } = req.body;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.assignTechnician(id, techId, providerId!);

      logger.info('Technician assigned to appointment', { appointmentId: id, techId, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }

  async sendNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { type, message } = req.body;
      const providerId = req.user?.providerOrgId;

      await appointmentService.sendNotification(id, type, message, providerId!);

      logger.info('Notification sent for appointment', { appointmentId: id, type, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        message: 'Notification sent successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  async confirmAppointment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.confirmAppointment(id, providerId!);

      logger.info('Appointment confirmed', { appointmentId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }

  async cancelAppointment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { reason } = req.body;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.cancelAppointment(id, reason, providerId!);

      logger.info('Appointment cancelled', { appointmentId: id, reason, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }

  async completeAppointment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const providerId = req.user?.providerOrgId;

      const appointment = await appointmentService.completeAppointment(id, providerId!);

      logger.info('Appointment completed', { appointmentId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: appointment,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new AppointmentController();
