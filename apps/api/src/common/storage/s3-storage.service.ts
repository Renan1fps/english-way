import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HttpStatus } from '@nestjs/common';
import type { StorageSettings } from '../config';
import { ProblemException } from '../errors';
import { PRESIGNED_URL_TTL_SECONDS, StorageService } from './storage.service';
import type { PresignedPut, PutRequest, StoredObject } from './storage.service';

type Connection = { client: S3Client; bucket: string };

function connect({ bucket, ...settings }: StorageSettings): Connection {
  const { accessKeyId, secretAccessKey, ...client } = settings;
  return {
    bucket,
    client: new S3Client({
      ...client,
      credentials: { accessKeyId, secretAccessKey },
      // By default the SDK signs a checksum of an empty body into presigned PUT URLs.
      requestChecksumCalculation: 'WHEN_REQUIRED',
    }),
  };
}

export class S3StorageService extends StorageService {
  private readonly connection: Connection | null;

  /** Without settings the API still starts, and every storage call answers 503. */
  constructor(settings: StorageSettings | null) {
    super();
    this.connection = settings && connect(settings);
  }

  async presignPut({ key, mime, sizeBytes }: PutRequest): Promise<PresignedPut> {
    const { client, bucket } = this.connected();
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      ContentType: mime,
      ContentLength: sizeBytes,
    });
    // Signing both headers makes the storage refuse another type or size.
    const uploadUrl = await getSignedUrl(client, command, {
      expiresIn: PRESIGNED_URL_TTL_SECONDS,
      signableHeaders: new Set(['content-type', 'content-length']),
    });
    return { uploadUrl, headers: { 'Content-Type': mime } };
  }

  async presignGet(key: string, filename: string): Promise<string> {
    const { client, bucket } = this.connected();
    const command = new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${filename}"`,
    });
    return getSignedUrl(client, command, { expiresIn: PRESIGNED_URL_TTL_SECONDS });
  }

  async head(key: string): Promise<StoredObject | null> {
    const { client, bucket } = this.connected();
    try {
      const object = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return { mime: object.ContentType ?? '', sizeBytes: object.ContentLength ?? 0 };
    } catch (error) {
      if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    const { client, bucket } = this.connected();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }

  async deletePrefix(prefix: string): Promise<void> {
    // An empty prefix would match the whole bucket.
    if (!prefix) throw new Error('deletePrefix requires a prefix');
    // Without storage nothing can have been uploaded, so there is nothing to delete.
    if (!this.connection) return;
    const { client, bucket } = this.connection;
    let token: string | undefined;
    do {
      const query = { Bucket: bucket, Prefix: prefix, ContinuationToken: token };
      const page = await client.send(new ListObjectsV2Command(query));
      for (const { Key } of page.Contents ?? []) await this.delete(Key!);
      token = page.NextContinuationToken;
    } while (token);
  }

  private connected(): Connection {
    if (this.connection) return this.connection;
    throw new ProblemException(
      HttpStatus.SERVICE_UNAVAILABLE,
      'STORAGE_NOT_CONFIGURED',
      'File storage is not configured',
    );
  }
}
