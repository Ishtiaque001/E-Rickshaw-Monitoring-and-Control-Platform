import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UploadedFile,
  UseFilters,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedRequest } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/entities/user.entity.js';
import { DocumentService } from './document.service.js';
import { DocumentUploadGuard } from './document-upload.guard.js';
import { UploadDocumentDto } from './dtos/upload-document.dto.js';
import { MulterExceptionFilter } from './multer-exception.filter.js';

@ApiTags('Documents')
@ApiBearerAuth()
@Controller('applications/:applicationId/documents')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OPERATOR, UserRole.OWNER)
export class DocumentController {
  constructor(private readonly documents: DocumentService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.OWNER)
  @UseGuards(DocumentUploadGuard)
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({
    summary: 'Upload a JPG, PNG or PDF (up to 2 MiB) to a pending application',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    required: true,
    schema: {
      type: 'object',
      required: ['documentType', 'file'],
      properties: {
        documentType: { type: 'string', minLength: 2, maxLength: 100 },
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  @UseFilters(MulterExceptionFilter)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 1 },
    }),
  )
  upload(
    @Param('applicationId', ParseIntPipe) applicationId: number,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: Express.Multer.File,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documents.upload(applicationId, dto, file, request.user);
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  @ApiOperation({ summary: 'List documents for an application' })
  findAll(
    @Param('applicationId', ParseIntPipe) applicationId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documents.findAll(applicationId, request.user);
  }

  @Get(':documentId/download')
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @ApiOperation({ summary: 'Download a private supporting document' })
  download(
    @Param('applicationId', ParseIntPipe) applicationId: number,
    @Param('documentId', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.documents.download(applicationId, id, request.user);
  }
}
