/** How long a presigned URL stays valid. */
export const PRESIGNED_URL_TTL_SECONDS = 10 * 60;

export type PresignedPut = {
  uploadUrl: string;
  /** Headers the client has to send with the PUT, because they are part of the signature. */
  headers: Record<string, string>;
};

export type StoredObject = { mime: string; sizeBytes: number };

export type PutRequest = { key: string; mime: string; sizeBytes: number };

/** Object storage (S3 compatible). Tests replace it with InMemoryStorage. */
export abstract class StorageService {
  abstract presignPut(request: PutRequest): Promise<PresignedPut>;
  abstract presignGet(key: string, filename: string): Promise<string>;
  /** Null when there is no object under the key. */
  abstract head(key: string): Promise<StoredObject | null>;
  /** Succeeds when the object is already gone. */
  abstract delete(key: string): Promise<void>;
  /** Deletes every object under the prefix, including uploads that never became a record. */
  abstract deletePrefix(prefix: string): Promise<void>;
}
