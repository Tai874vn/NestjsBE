/**
 * HTTP controller for the users module covering admin user management, candidate browsing, user profiles, resumes, skills, certifications, portfolios, and uploads. Routes: GET /api/users/profile/:id -> getPublicProfile(), POST /api/users -> create(), GET /api/users -> findAll(), GET /api/users/paginated-search -> findAllWithPagination(), GET /api/users/search/:name -> searchByName(), GET /api/users/candidates -> findCandidates(), GET /api/users/me/profile -> getMyProfile(), PATCH /api/users/me/profile -> updateMyProfile(), PUT /api/users/me/resume -> importResume(), POST /api/users/me/resume/file -> uploadResumeFile(), GET /api/users/me/resume -> getMyResume(), POST /api/users/me/resume/seniority -> predictMyResumeSeniority(), PUT /api/users/me/profile/skills -> replaceProfileSkills(), PUT /api/users/me/profile/certifications -> replaceProfileCertifications(), POST /api/users/me/profile/portfolio -> createPortfolioItem(), PUT /api/users/me/profile/portfolio/:id -> updatePortfolioItem(), DELETE /api/users/me/profile/portfolio/:id -> deletePortfolioItem(), GET /api/users/:id -> findOne(), PUT /api/users/:id -> update(), DELETE /api/users/:id -> remove(), POST /api/users/upload-avatar -> uploadAvatar(), POST /api/users/upload-cover -> uploadCover().
 *
 * Calls: UsersService; CandidateDirectoryService; UserProfileService; UserResumeService; UserPortfolioService; UserUploadsService; JwtAuthGuard; RolesGuard
 * Used by:
 *   - src/modules/users/users.module.ts
 */

import {
  Controller,
  Get,
  Post,
  Body,
  Put,
  Patch,
  Param,
  Delete,
  Query,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
  UseGuards,
  ForbiddenException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsersService } from '../services/users.service';
import { CreateUserDto } from '../dto/create-user.dto';
import { UpdateUserDto } from '../dto/update-user.dto';
import {
  ReplaceProfileCertificationsDto,
  ReplaceProfileSkillsDto,
  UpdateMyProfileDto,
  UpsertPortfolioItemDto,
} from '../dto/profile.dto';
import { ImportResumeDto } from '../dto/import-resume.dto';
import { CandidateDirectoryQueryDto } from '../dto/candidate-directory-query.dto';
import { PaginationDto } from '../../../common/dto/pagination.dto';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { ValidatedUser } from '../../../types';
import { Role } from '../../../common/constants/roles';
import {
  documentUploadOptions,
  imageUploadOptions,
} from '../../storage/utils/upload-options';
import { CandidateDirectoryService } from '../services/candidate-directory.service';
import { UserPortfolioService } from '../services/user-portfolio.service';
import { UserProfileService } from '../services/user-profile.service';
import { UserResumeService } from '../services/user-resume.service';
import { UserUploadsService } from '../services/user-uploads.service';

/** User CRUD, public/own profiles, skills, certifications, portfolio, resume, uploads, and candidate routes under /api/users. */
@ApiTags('Users')
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly candidateDirectoryService: CandidateDirectoryService,
    private readonly userResumeService: UserResumeService,
    private readonly userPortfolioService: UserPortfolioService,
    private readonly userProfileService: UserProfileService,
    private readonly userUploadsService: UserUploadsService,
  ) {}

  @Public()
  @Get('profile/:id')
  @ApiOperation({ summary: 'Get public user profile (like LinkedIn)' })
  getPublicProfile(@Param('id', ParseIntPipe) id: number) {
    return this.userProfileService.getPublicProfile(id);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a new user (Admin only)' })
  create(@Body() createUserDto: CreateUserDto) {
    return this.usersService.create(createUserDto);
  }

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get all users (Admin only)' })
  findAll() {
    return this.usersService.findAll();
  }

  @Get('paginated-search')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Search users with pagination (Admin only)' })
  findAllWithPagination(@Query() paginationDto: PaginationDto) {
    return this.usersService.findAllWithPagination(paginationDto);
  }

  @Get('search/:name')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Search users by name (Admin only)' })
  searchByName(@Param('name') name: string) {
    return this.usersService.searchByName(name);
  }

  @Get('candidates')
  @Roles(Role.EMPLOYER, Role.ADMIN)
  @ApiOperation({ summary: 'Browse completed worker profiles for recruiters' })
  findCandidates(@Query() query: CandidateDirectoryQueryDto) {
    return this.candidateDirectoryService.findCandidates(query);
  }

  @Get('me/profile')
  @ApiOperation({ summary: 'Get editable profile for current user' })
  getMyProfile(@CurrentUser() user: ValidatedUser) {
    return this.userProfileService.getMyProfile(user.id);
  }

  @Patch('me/profile')
  @ApiOperation({ summary: 'Update editable profile fields for current user' })
  updateMyProfile(
    @Body() updateProfileDto: UpdateMyProfileDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userProfileService.updateMyProfile(user.id, updateProfileDto);
  }

  @Put('me/resume')
  @ApiOperation({ summary: 'Import extracted CV/resume JSON for current user' })
  importResume(
    @Body() importResumeDto: ImportResumeDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userResumeService.importResume(user.id, importResumeDto);
  }

  @Post('me/resume/file')
  @ApiOperation({ summary: 'Upload CV/resume file for current user' })
  @UseInterceptors(FileInterceptor('file', documentUploadOptions))
  async uploadResumeFile(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userUploadsService.uploadResumeFile(user.id, file);
  }

  @Get('me/resume')
  @ApiOperation({ summary: 'Get imported CV/resume JSON for current user' })
  getMyResume(@CurrentUser() user: ValidatedUser) {
    return this.userResumeService.getMyResume(user.id);
  }

  @Post('me/resume/seniority')
  @ApiOperation({
    summary: 'Predict and save resume seniority for current user',
  })
  predictMyResumeSeniority(@CurrentUser() user: ValidatedUser) {
    return this.userResumeService.predictResumeSeniority(user.id);
  }

  @Put('me/profile/skills')
  @ApiOperation({ summary: 'Replace current user profile skills' })
  replaceProfileSkills(
    @Body() replaceSkillsDto: ReplaceProfileSkillsDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userProfileService.replaceProfileSkills(
      user.id,
      replaceSkillsDto,
    );
  }

  @Put('me/profile/certifications')
  @ApiOperation({ summary: 'Replace current user profile certifications' })
  replaceProfileCertifications(
    @Body() replaceCertificationsDto: ReplaceProfileCertificationsDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userProfileService.replaceProfileCertifications(
      user.id,
      replaceCertificationsDto,
    );
  }

  @Post('me/profile/portfolio')
  @ApiOperation({ summary: 'Create current user portfolio item' })
  createPortfolioItem(
    @Body() portfolioDto: UpsertPortfolioItemDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userPortfolioService.createPortfolioItem(user.id, portfolioDto);
  }

  @Put('me/profile/portfolio/:id')
  @ApiOperation({ summary: 'Update current user portfolio item' })
  updatePortfolioItem(
    @Param('id', ParseIntPipe) id: number,
    @Body() portfolioDto: UpsertPortfolioItemDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userPortfolioService.updatePortfolioItem(
      user.id,
      id,
      portfolioDto,
    );
  }

  @Delete('me/profile/portfolio/:id')
  @ApiOperation({ summary: 'Delete current user portfolio item' })
  deletePortfolioItem(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userPortfolioService.deletePortfolioItem(user.id, id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get user details (own profile or admin)' })
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: ValidatedUser,
  ) {
    if (id !== user.id && user.role !== Role.ADMIN) {
      throw new ForbiddenException('You can only view your own profile');
    }
    return this.usersService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Update user (own profile or admin)' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() user: ValidatedUser,
  ) {
    if (id !== user.id && user.role !== Role.ADMIN) {
      throw new ForbiddenException('You can only update your own profile');
    }
    // A user's own new address must be proved first: it waits as `pendingEmail` and the link
    // goes to it. An admin's change is saved as it is.
    const { email, ...rest } = updateUserDto;
    if (email && user.role !== Role.ADMIN) {
      const result = await this.usersService.update(id, rest);
      const change = await this.usersService.requestOwnEmailChange(id, email);
      return { ...result, content: { ...result.content, ...change } };
    }
    return this.usersService.update(id, updateUserDto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete user (Admin only)' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.usersService.remove(id);
  }

  @Post('upload-avatar')
  @ApiOperation({ summary: 'Upload avatar for current user' })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  async uploadAvatar(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userUploadsService.uploadAvatar(user.id, file);
  }

  @Post('upload-cover')
  @ApiOperation({ summary: 'Upload cover image for current user' })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  async uploadCover(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: ValidatedUser,
  ) {
    return this.userUploadsService.uploadCover(user.id, file);
  }
}
