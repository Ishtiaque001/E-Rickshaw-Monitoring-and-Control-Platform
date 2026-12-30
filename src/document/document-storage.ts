import { NotFoundException } from '@nestjs/common';
import { join } from 'node:path';

export const documentDirectory = join(process.cwd(), 'uploads', 'documents');

export function resolveDocumentPath(storedPath: string): string {
  const normalized = storedPath.replaceAll('\\', '/');
  const match =
    /^uploads\/documents\/([a-f0-9-]{36}\.(?:jpg|jpeg|png|pdf))$/i.exec(
      normalized,
    );
  if (!match) throw new NotFoundException('Document file not found');
  return join(documentDirectory, match[1]);
}
