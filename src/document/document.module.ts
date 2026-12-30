import { Module } from '@nestjs/common';
import { ApplicationModule } from '../application/application.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { DocumentController } from './document.controller.js';
import { DocumentUploadGuard } from './document-upload.guard.js';
import { DocumentService } from './document.service.js';

@Module({
  imports: [ApplicationModule, AuthModule],
  controllers: [DocumentController],
  providers: [DocumentService, DocumentUploadGuard],
  exports: [DocumentService],
})
export class DocumentModule {}
