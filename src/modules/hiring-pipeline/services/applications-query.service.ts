/**
 * Read-only query service for fetching a single hiring application detail page and building applicant resume summaries in the hiring-pipeline module.
 * Checks viewer access and combines post card data, pipeline counts, interviews, history events, and career info.
 *
 * Calls: prisma.hiringApplication; pipelineCounts; toHiringPostCard; toViewerApplications; candidateCareer; cleanResumeJobs; resumeEducation; yearsInOccupation
 * Used by:
 *   - src/modules/hiring-pipeline/hiring-pipeline.module.ts
 *   - src/modules/hiring-pipeline/services/application-pipeline.service.ts
 *   - src/modules/hiring-pipeline/services/applications.service.ts
 *   - src/modules/hiring-pipeline/services/interviews.service.ts
 *   - src/modules/hiring-pipeline/services/video-call.service.ts
 *   - src/modules/hiring-posts/services/hiring-posts.service.ts
 */

import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Role } from '../../../common/constants/roles';
import { PrismaService } from '../../../prisma.service';
import {
  hiringPostInclude,
  pipelineCounts,
  toHiringPostCard,
  toViewerApplications,
} from '../../hiring-posts/utils/hiring-post-card';
import { candidateCareer } from '../../users/services/candidate-directory.service';
import { toPublicDocumentUrl } from '../../storage/utils/storage-paths';
import { asRecord } from '../../users/utils/resume-ai-payload';
import {
  cleanResumeJobs,
  relatedYears,
  resumeEducation,
  yearsInOccupation,
} from '../../users/utils/resume-career';

/** Who is looking: the signed-in user's id and role. */
export type Viewer = { id: number; role: Role };

/** The resume columns the summary is built from (shared by the detail page and the applicants list). */
export const resumeSelect = {
  data: true,
  predictedSeniority: true,
  predictedSeniorityMetadata: true,
  sourceFileUrl: true,
  sourceFileName: true,
  sourceFileMimeType: true,
  sourceFileSize: true,
} satisfies Prisma.UserResumeSelect;

/** Interviews of one application, round 1 first (shared by the detail page and the applicants list). */
export const interviewsInclude = {
  orderBy: { round: 'asc' as const },
} satisfies Prisma.HiringApplication$interviewsArgs;

const detailInclude = {
  hiringPost: { include: hiringPostInclude },
  applicant: {
    select: {
      id: true,
      name: true,
      avatar: true,
      headline: true,
      location: true,
      profileSkills: {
        select: { id: true, name: true, level: true, sortOrder: true },
        orderBy: [{ sortOrder: 'asc' as const }, { id: 'asc' as const }],
      },
      resume: { select: resumeSelect },
    },
  },
  interviews: interviewsInclude,
  events: {
    orderBy: [{ createdAt: 'asc' as const }, { id: 'asc' as const }],
    include: { actor: { select: { id: true, name: true } } },
  },
} satisfies Prisma.HiringApplicationInclude;

type StoredDetail = Prisma.HiringApplicationGetPayload<{
  include: typeof detailInclude;
}>;
type StoredResume = StoredDetail['applicant']['resume'];

/**
 * The part of the resume a recruiter reads on the applicant panel. Null when no resume is saved.
 * Occupation, level and years come from candidateCareer (the same numbers the candidate search shows:
 * the years the AI level was decided on). Before any AI result the years are counted from the jobs.
 * Skills are the applicant's profile skills (the one shared skill list).
 * Used by the detail page and by the recruiter's applicants list, so both show the same object.
 */
export function toResumeSummary(
  resume: StoredResume,
  profileSkills: Array<{ name: string }>,
) {
  const career = candidateCareer(resume);
  if (!resume || !career) return null;
  const data = asRecord(resume.data);
  return {
    occupation: career.occupationCode,
    occupationTitle: career.occupationTitle,
    years: career.yearsInOccupation ?? yearsInOccupation(data),
    relatedYears: career.relatedYears ?? relatedYears(data),
    level: career.level,
    jobs: cleanResumeJobs(data.Jobs),
    degree: resumeEducation(data)?.degree ?? null,
    skills: profileSkills.map((skill) => skill.name),
  };
}

/**
 * The applicant's CV file, attached to the application so the recruiter can open it. Null when the candidate
 * uploaded no file. `url` is the authenticated download path (/api/files/documents/...): the files controller
 * still checks that the viewer is the candidate, an admin, or the recruiter of a post the candidate applied to.
 * It is the candidate's current CV file, so a newer upload replaces what the recruiter sees.
 */
export function toCvFile(resume: StoredResume) {
  const url = toPublicDocumentUrl(resume?.sourceFileUrl);
  if (!resume || !url) return null;
  return {
    url,
    name: resume.sourceFileName?.trim() || 'CV',
    mimeType: resume.sourceFileMimeType ?? null,
    size: resume.sourceFileSize ?? null,
  };
}

/** The file sent with the offer (for example the contract), as an authenticated download path; null without one. */
export function toOfferFile(application: {
  offerFileUrl: string | null;
  offerFileName: string | null;
  offerFileMimeType: string | null;
  offerFileSize: number | null;
}) {
  const url = toPublicDocumentUrl(application.offerFileUrl);
  if (!url) return null;
  return {
    url,
    name: application.offerFileName?.trim() || 'Offer',
    mimeType: application.offerFileMimeType ?? null,
    size: application.offerFileSize ?? null,
  };
}

/**
 * Reading one application for its detail page (the recruiter's applicant panel or the candidate's
 * "my application" page). Split from ApplicationsService, which changes applications.
 */
@Injectable()
export class ApplicationsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * One application with its post card, the applicant, the resume, the interviews (by round) and the
   * history (oldest first, each with who did it).
   * Only the post's owner, an admin, or the applicant may see it; anyone else gets 403.
   * `viewerRole` tells the page which side it is drawing: 'candidate' for the applicant, else 'recruiter'.
   */
  async getApplicationDetail(id: number, viewer: Viewer) {
    const application = await this.prisma.hiringApplication.findUnique({
      where: { id },
      include: detailInclude,
    });
    if (!application) {
      throw new NotFoundException(`Hiring application with ID ${id} not found`);
    }
    const isApplicant = application.applicantId === viewer.id;
    const isOwner = application.hiringPost.recruiterId === viewer.id;
    if (!isApplicant && !isOwner && viewer.role !== Role.ADMIN) {
      throw new ForbiddenException('You cannot view this application.');
    }

    const counts = await pipelineCounts(this.prisma, [
      application.hiringPostId,
    ]);
    const { resume, ...applicant } = application.applicant;
    // The applicant sees their own application on the post card (viewerHasApplied is false once they
    // withdrew, then they may apply again); a recruiter never applied to their own post, so for them
    // it stays empty.
    const applied = isApplicant
      ? toViewerApplications([application])
      : undefined;
    const {
      offerFileUrl,
      offerFileName,
      offerFileMimeType,
      offerFileSize,
      ...rest
    } = application;
    return {
      ...rest,
      offerFile: toOfferFile({
        offerFileUrl,
        offerFileName,
        offerFileMimeType,
        offerFileSize,
      }),
      hiringPost: toHiringPostCard(application.hiringPost, applied, counts),
      applicant,
      resume: toResumeSummary(resume, applicant.profileSkills),
      cvFile: toCvFile(resume),
      viewerRole: isApplicant ? ('candidate' as const) : ('recruiter' as const),
    };
  }
}

export type ApplicationDetail = Awaited<
  ReturnType<ApplicationsQueryService['getApplicationDetail']>
>;
