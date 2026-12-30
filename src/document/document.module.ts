import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationModule } from '../application/application.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { User } from '../users/entities/user.entity.js';
import { DocumentController } from './document.controller.js';
import { DocumentUploadGuard } from './document-upload.guard.js';
import { DocumentService } from './document.service.js';

@Module({
  imports: [ApplicationModule, AuthModule, TypeOrmModule.forFeature([User])],
  controllers: [DocumentController],
  providers: [DocumentService, DocumentUploadGuard],
  exports: [DocumentService],
})
export class DocumentModule {}

