import { Request, Response, NextFunction } from 'express';
import providerService from '../services/providerService';
import logger from '../utils/logger';

export class ProviderController {
  async getProvider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Ensure user can only access their own provider data
      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized to access this provider',
        });
        return;
      }

      const provider = await providerService.getProviderById(id);

      res.status(200).json({
        status: 'success',
        data: provider,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateProvider(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const updateData = req.body;

      // Ensure user can only update their own provider data
      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized to update this provider',
        });
        return;
      }

      const provider = await providerService.updateProvider(id, updateData);

      logger.info('Provider updated', { providerId: id, userId: req.user?.userId });

      res.status(200).json({
        status: 'success',
        data: provider,
      });
    } catch (error) {
      next(error);
    }
  }

  async getTerritories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      const territories = await providerService.getTerritories(id);

      res.status(200).json({
        status: 'success',
        data: territories,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateTerritories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { territories } = req.body;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      const result = await providerService.updateTerritories(id, territories);

      logger.info('Territories updated', { providerId: id, territories });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async getDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      const documents = await providerService.getDocuments(id);

      res.status(200).json({
        status: 'success',
        data: documents,
      });
    } catch (error) {
      next(error);
    }
  }

  async uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      if (!(req as any).file) {
        res.status(400).json({
          status: 'error',
          message: 'No file uploaded',
        });
        return;
      }

      const document = await providerService.uploadDocument(id, (req as any).file, req.body.type);

      logger.info('Document uploaded', { providerId: id, documentType: req.body.type });

      res.status(201).json({
        status: 'success',
        data: document,
      });
    } catch (error) {
      next(error);
    }
  }

  async deleteDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id, documentId } = req.params;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      await providerService.deleteDocument(id, documentId);

      logger.info('Document deleted', { providerId: id, documentId });

      res.status(200).json({
        status: 'success',
        message: 'Document deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  async getServiceAreas(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      const serviceAreas = await providerService.getServiceAreas(id);

      res.status(200).json({
        status: 'success',
        data: serviceAreas,
      });
    } catch (error) {
      next(error);
    }
  }

  async updateServiceAreas(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { serviceAreas } = req.body;

      if (req.user?.providerOrgId !== id && req.user?.role !== 'Admin') {
        res.status(403).json({
          status: 'error',
          message: 'Unauthorized',
        });
        return;
      }

      const result = await providerService.updateServiceAreas(id, serviceAreas);

      logger.info('Service areas updated', { providerId: id });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export default new ProviderController();
