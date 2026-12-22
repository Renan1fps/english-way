import { PRESIGNED_URL_TTL_SECONDS, StorageService } from './storage.service';
import type { PresignedPut, PutRequest, StoredObject } from './storage.service';

const BASE_URL = 'https://storage.test';

/** For tests. `put` stands for the upload the browser makes to the presigned URL. */
export class InMemoryStorage extends StorageService {
  readonly objects = new Map<string, StoredObject>();

  put(key: string, object: StoredObject): void {
    this.objects.set(key, object);
  }

  clear(): void {
    this.objects.clear();
  }

  async presignPut({ key, mime }: PutRequest): Promise<PresignedPut> {
    return { uploadUrl: this.url(key, 'PUT'), headers: { 'Content-Type': mime } };
  }

  async presignGet(key: string, filename: string): Promise<string> {
    return `${this.url(key, 'GET')}&filename=${encodeURIComponent(filename)}`;
  }

  async head(key: string): Promise<StoredObject | null> {
    return this.objects.get(key) ?? null;
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  async deletePrefix(prefix: string): Promise<void> {
    for (const key of this.objects.keys()) {
      if (key.startsWith(prefix)) this.objects.delete(key);
    }
  }

  private url(key: string, method: string): string {
    return `${BASE_URL}/${key}?method=${method}&expires=${PRESIGNED_URL_TTL_SECONDS}`;
  }
}
