import {
  BadRequestException,
  FileTypeValidator,
  Injectable,
  Logger,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, open, realpath, unlink } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { DataSource } from 'typeorm';
import { ApplicationService } from '../application/application.service.js';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { documentDirectory, resolveDocumentPath } from './document-storage.js';
import { Document } from './entities/document.entity.js';
import type { UploadDocumentDto } from './dtos/upload-document.dto.js';

type DocumentActor = AuthenticatedRequest['user'];

const extensions: ReadonlyMap<string, readonly string[]> = new Map([
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']],
  ['application/pdf', ['.pdf']],
]);

function metadata(document: Document, applicationId: number) {
  const { id, documentType, mimeType, uploadedAt } = document;
  return { id, applicationId, documentType, mimeType, uploadedAt };
}

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    private readonly dataSource: DataSource,
    private readonly applications: ApplicationService,
  ) {}

  async upload(
    applicationId: number,
    dto: UploadDocumentDto,
    file: Express.Multer.File,
    actor: DocumentActor,
  ) {
    const extension = file && extname(file.originalname).toLowerCase();
    if (
      !file ||
      !extensions.get(file.mimetype)?.includes(extension) ||
      !(await new FileTypeValidator({ fileType: file.mimetype }).isValid(file))
    ) {
      throw new BadRequestException('Upload a valid JPG, PNG or PDF file');
    }

    const filename = `${randomUUID()}${extension}`;
    const path = join(documentDirectory, filename);
    let cleanup = false;
    try {
      return await this.dataSource.transaction(async (manager) => {
        const application = await this.applications.lockPending(
          applicationId,
          actor,
          manager,
        );
        await mkdir(documentDirectory, { recursive: true });
        const handle = await open(path, 'wx', 0o600);
        cleanup = true;
        try {
          await handle.writeFile(file.buffer);
        } finally {
          await handle.close();
        }
        const documents = manager.getRepository(Document);
        const saved = await documents.save(
          documents.create({
            application,
            documentType: dto.documentType,
            filePath: `uploads/documents/${filename}`,
            mimeType: file.mimetype,
          }),
        );
        return metadata(saved, applicationId);
      });
    } catch (error) {
      if (cleanup) {
        await unlink(path).catch(() =>
          this.logger.warn('Could not clean up a failed document upload'),
        );
      }
      throw error;
    }
  }

  async findAll(applicationId: number, actor: DocumentActor) {
    await this.applications.findOne(applicationId, actor);
    const documents = await this.dataSource.getRepository(Document).find({
      where: { application: { id: applicationId } },
      order: { uploadedAt: 'DESC', id: 'DESC' },
    });
    return documents.map((document) => metadata(document, applicationId));
  }

  async download(applicationId: number, id: number, actor: DocumentActor) {
    await this.applications.findOne(applicationId, actor);
    const document = await this.dataSource.getRepository(Document).findOneBy({
      id,
      application: { id: applicationId },
    });
    if (!document) throw new NotFoundException('Document not found');

    const path = resolveDocumentPath(document.filePath);
    try {
      const actualPath = await realpath(path);
      if (
        actualPath !== join(await realpath(documentDirectory), basename(path))
      ) {
        throw new NotFoundException('Document file not found');
      }
      const handle = await open(actualPath, 'r');
      return new StreamableFile(handle.createReadStream(), {
        type: 'application/octet-stream',
        disposition: `attachment; filename="document-${id}${extname(path)}"`,
      });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundException('Document file not found');
      }
      throw error;
    }
  }
}
