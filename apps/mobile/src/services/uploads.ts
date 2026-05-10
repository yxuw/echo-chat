import type { UploadedAsset } from '@echochat/shared';
import { http } from './http';

export const uploadsApi = {
  upload: (filePath: string, token: string) =>
    http.upload<UploadedAsset>('/uploads', filePath, token),
};
