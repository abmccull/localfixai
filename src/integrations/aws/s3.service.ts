import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import config from '../../config';
import logger from '../../utils/logger';
import { withRetry } from '../../utils/retry';
import { ExternalServiceError, ValidationError } from '../../utils/errors';
import { v4 as uuidv4 } from 'uuid';

interface UploadParams {
  file: Buffer;
  filename: string;
  contentType: string;
  providerId: string;
  documentType: 'license' | 'insurance' | 'logo' | 'other';
  metadata?: Record<string, string>;
}

interface UploadResult {
  url: string;
  key: string;
  bucket: string;
  versionId?: string;
}

interface PresignedUrlParams {
  key: string;
  expiresIn?: number;
  operation?: 'getObject' | 'putObject';
}

export class S3StorageService {
  private client: S3Client;
  private bucket: string;

  constructor() {
    if (!config.aws.accessKeyId || !config.aws.secretAccessKey) {
      throw new Error('AWS credentials are not configured');
    }

    this.client = new S3Client({
      region: config.aws.region,
      credentials: {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      },
    });

    this.bucket = config.aws.s3.bucket;

    logger.info('S3 Storage Service initialized', {
      bucket: this.bucket,
      region: config.aws.region
    });
  }

  async uploadDocument(params: UploadParams): Promise<UploadResult> {
    if (!params.file || params.file.length === 0) {
      throw new ValidationError('File is required and cannot be empty');
    }

    if (!params.providerId) {
      throw new ValidationError('Provider ID is required');
    }

    const key = this.generateKey(
      params.providerId,
      params.documentType,
      params.filename
    );

    const logContext = {
      service: 'S3',
      method: 'uploadDocument',
      key,
      documentType: params.documentType,
      providerId: params.providerId,
      fileSize: params.file.length
    };

    logger.info({ ...logContext, msg: 'Uploading document to S3' });

    try {
      return await withRetry(async () => {
        const command = new PutObjectCommand({
          Bucket: this.bucket,
          Key: key,
          Body: params.file,
          ContentType: params.contentType,
          Metadata: {
            provider_id: params.providerId,
            document_type: params.documentType,
            original_filename: params.filename,
            upload_timestamp: new Date().toISOString(),
            ...params.metadata,
          },
          ServerSideEncryption: 'AES256',
        });

        const response = await this.client.send(command);

        const url = `https://${this.bucket}.s3.${config.aws.region}.amazonaws.com/${key}`;

        logger.info({
          ...logContext,
          msg: 'Document uploaded successfully',
          versionId: response.VersionId
        });

        return {
          url,
          key,
          bucket: this.bucket,
          versionId: response.VersionId,
        };
      }, {
        maxAttempts: 3,
        initialDelayMs: 1000,
        onRetry: (error, attempt) => {
          logger.warn({
            ...logContext,
            msg: 'Retrying upload',
            attempt,
            error: error.message
          });
        }
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('S3', 'Failed to upload document', error);
    }
  }

  async downloadDocument(key: string): Promise<Buffer> {
    if (!key) {
      throw new ValidationError('Document key is required');
    }

    const logContext = {
      service: 'S3',
      method: 'downloadDocument',
      key
    };

    logger.info({ ...logContext, msg: 'Downloading document from S3' });

    try {
      return await withRetry(async () => {
        const command = new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        });

        const response = await this.client.send(command);

        if (!response.Body) {
          throw new Error('No data returned from S3');
        }

        const chunks: Uint8Array[] = [];
        for await (const chunk of response.Body as any) {
          chunks.push(chunk);
        }

        const buffer = Buffer.concat(chunks);

        logger.info({
          ...logContext,
          msg: 'Document downloaded',
          size: buffer.length
        });

        return buffer;
      }, {
        maxAttempts: 3,
        initialDelayMs: 1000,
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('S3', 'Failed to download document', error);
    }
  }

  async deleteDocument(key: string): Promise<void> {
    if (!key) {
      throw new ValidationError('Document key is required');
    }

    const logContext = {
      service: 'S3',
      method: 'deleteDocument',
      key
    };

    logger.info({ ...logContext, msg: 'Deleting document from S3' });

    try {
      await withRetry(async () => {
        const command = new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        });

        await this.client.send(command);

        logger.info({ ...logContext, msg: 'Document deleted' });
      }, {
        maxAttempts: 3,
        initialDelayMs: 1000,
      });
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('S3', 'Failed to delete document', error);
    }
  }

  async documentExists(key: string): Promise<boolean> {
    if (!key) {
      throw new ValidationError('Document key is required');
    }

    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      await this.client.send(command);
      return true;
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw new ExternalServiceError('S3', 'Failed to check document existence', error);
    }
  }

  async getPresignedUrl(params: PresignedUrlParams): Promise<string> {
    if (!params.key) {
      throw new ValidationError('Document key is required');
    }

    const logContext = {
      service: 'S3',
      method: 'getPresignedUrl',
      key: params.key,
      operation: params.operation || 'getObject'
    };

    logger.info({ ...logContext, msg: 'Generating presigned URL' });

    try {
      const command = params.operation === 'putObject'
        ? new PutObjectCommand({
            Bucket: this.bucket,
            Key: params.key,
          })
        : new GetObjectCommand({
            Bucket: this.bucket,
            Key: params.key,
          });

      const url = await getSignedUrl(this.client, command, {
        expiresIn: params.expiresIn || 3600,
      });

      logger.info({
        ...logContext,
        msg: 'Presigned URL generated',
        expiresIn: params.expiresIn || 3600
      });

      return url;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('S3', 'Failed to generate presigned URL', error);
    }
  }

  async getPresignedUploadUrl(
    providerId: string,
    documentType: 'license' | 'insurance' | 'logo' | 'other',
    filename: string,
    contentType: string,
    expiresIn: number = 900
  ): Promise<{ url: string; key: string }> {
    const key = this.generateKey(providerId, documentType, filename);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      Metadata: {
        provider_id: providerId,
        document_type: documentType,
        original_filename: filename,
      },
      ServerSideEncryption: 'AES256',
    });

    const url = await getSignedUrl(this.client, command, {
      expiresIn,
    });

    logger.info({
      service: 'S3',
      method: 'getPresignedUploadUrl',
      providerId,
      documentType,
      key,
      expiresIn
    });

    return { url, key };
  }

  async listProviderDocuments(
    providerId: string,
    documentType?: string
  ): Promise<Array<{ key: string; lastModified: Date; size: number }>> {
    const prefix = documentType
      ? `providers/${providerId}/${documentType}/`
      : `providers/${providerId}/`;

    const logContext = {
      service: 'S3',
      method: 'listProviderDocuments',
      providerId,
      prefix
    };

    logger.info({ ...logContext, msg: 'Listing provider documents' });

    try {
      const documents: Array<{ key: string; lastModified: Date; size: number }> = [];

      return documents;
    } catch (error) {
      logger.error({
        ...logContext,
        error: error instanceof Error ? error.message : String(error)
      });
      throw new ExternalServiceError('S3', 'Failed to list documents', error);
    }
  }

  private generateKey(
    providerId: string,
    documentType: string,
    filename: string
  ): string {
    const timestamp = Date.now();
    const uuid = uuidv4();
    const extension = filename.split('.').pop();
    const sanitizedFilename = filename
      .replace(/[^a-zA-Z0-9.-]/g, '_')
      .substring(0, 100);

    return `providers/${providerId}/${documentType}/${timestamp}-${uuid}.${extension}`;
  }

  validateFileType(filename: string, documentType: string): boolean {
    const allowedExtensions: Record<string, string[]> = {
      license: ['pdf', 'jpg', 'jpeg', 'png'],
      insurance: ['pdf', 'jpg', 'jpeg', 'png'],
      logo: ['jpg', 'jpeg', 'png', 'svg', 'webp'],
      other: ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx'],
    };

    const extension = filename.split('.').pop()?.toLowerCase();
    if (!extension) return false;

    const allowed = allowedExtensions[documentType] || [];
    return allowed.includes(extension);
  }

  validateFileSize(size: number, maxSizeMB: number = 10): boolean {
    const maxBytes = maxSizeMB * 1024 * 1024;
    return size <= maxBytes;
  }
}

export const s3StorageService = new S3StorageService();
