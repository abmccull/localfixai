import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import dotenv from 'dotenv';
import logger from '../utils/logger';

dotenv.config();

const s3Config = {
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  },
};

if (process.env.S3_ENDPOINT) {
  Object.assign(s3Config, { endpoint: process.env.S3_ENDPOINT });
}

class S3Service {
  private client: S3Client;
  private bucketName: string;

  constructor() {
    this.client = new S3Client(s3Config);
    this.bucketName = process.env.S3_BUCKET_NAME || 'localfix-documents';
  }

  public async uploadFile(key: string, body: Buffer, contentType?: string): Promise<string> {
    try {
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: body,
        ContentType: contentType,
        ServerSideEncryption: 'AES256',
      });

      await this.client.send(command);
      logger.info('File uploaded to S3', { key });

      return `https://${this.bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
    } catch (error) {
      logger.error('S3 upload error', { key, error });
      throw error;
    }
  }

  public async getFile(key: string): Promise<Buffer> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      const response = await this.client.send(command);
      const stream = response.Body as NodeJS.ReadableStream;

      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(chunk as Buffer);
      }

      return Buffer.concat(chunks);
    } catch (error) {
      logger.error('S3 get file error', { key, error });
      throw error;
    }
  }

  public async deleteFile(key: string): Promise<void> {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      await this.client.send(command);
      logger.info('File deleted from S3', { key });
    } catch (error) {
      logger.error('S3 delete error', { key, error });
      throw error;
    }
  }

  public async generatePresignedUrl(
    key: string,
    expiresIn: number = 3600,
    operation: 'get' | 'put' = 'get'
  ): Promise<string> {
    try {
      const command = operation === 'get'
        ? new GetObjectCommand({ Bucket: this.bucketName, Key: key })
        : new PutObjectCommand({ Bucket: this.bucketName, Key: key });

      const url = await getSignedUrl(this.client, command, { expiresIn });
      logger.info('Presigned URL generated', { key, operation, expiresIn });

      return url;
    } catch (error) {
      logger.error('S3 presigned URL error', { key, error });
      throw error;
    }
  }

  public async uploadDocument(
    providerOrgId: string,
    documentType: 'license' | 'insurance',
    fileName: string,
    fileBuffer: Buffer,
    contentType: string
  ): Promise<string> {
    const key = `providers/${providerOrgId}/${documentType}/${Date.now()}-${fileName}`;
    return this.uploadFile(key, fileBuffer, contentType);
  }
}

export default new S3Service();
