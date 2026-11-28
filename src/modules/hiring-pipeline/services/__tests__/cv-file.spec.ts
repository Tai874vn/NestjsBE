/**
 * Tests for toCvFile: the CV file a recruiter can open from an application.
 *
 * Calls: toCvFile
 * Used by:
 *   - Jest
 */
import { toCvFile } from '../applications-query.service';

const resume = (file: Partial<Record<string, unknown>>) =>
  ({
    data: {},
    predictedSeniority: null,
    predictedSeniorityMetadata: null,
    sourceFileUrl: null,
    sourceFileName: null,
    sourceFileMimeType: null,
    sourceFileSize: null,
    ...file,
  }) as Parameters<typeof toCvFile>[0];

describe('toCvFile', () => {
  it('is null without a resume or without an uploaded file', () => {
    expect(toCvFile(null)).toBeNull();
    expect(toCvFile(resume({}))).toBeNull();
  });

  it('gives the authenticated download path, never the raw storage key', () => {
    const key = 'documents/resumes/123e4567-e89b-42d3-a456-426614174000.pdf';
    expect(
      toCvFile(
        resume({
          sourceFileUrl: key,
          sourceFileName: 'Vy Pham CV.pdf',
          sourceFileMimeType: 'application/pdf',
          sourceFileSize: 81234,
        }),
      ),
    ).toEqual({
      url: `/api/files/${key}`,
      name: 'Vy Pham CV.pdf',
      mimeType: 'application/pdf',
      size: 81234,
    });
  });

  it('drops a stored value that is not a document key', () => {
    expect(toCvFile(resume({ sourceFileUrl: '../../etc/passwd' }))).toBeNull();
  });
});
