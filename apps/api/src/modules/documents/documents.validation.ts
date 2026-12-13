import { BadRequestError } from '../../utils/errors.js';

const PDF_MAGIC_HEADER = '%PDF-';

export function validatePdfUpload(params: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
  maxBytes: number;
}): void {
  if (!params.buffer || params.size <= 0) {
    throw new BadRequestError('Uploaded file is empty');
  }
  if (params.size > params.maxBytes) {
    const maxMb = Math.round(params.maxBytes / (1024 * 1024));
    throw new BadRequestError(`File size exceeds maximum limit of ${maxMb} MB`);
  }
  if (params.mimetype !== 'application/pdf') {
    throw new BadRequestError('Only application/pdf files are permitted');
  }
  if (!params.originalname.toLowerCase().endsWith('.pdf')) {
    throw new BadRequestError('Uploaded file must have a .pdf extension');
  }
  const header = params.buffer.subarray(0, 5).toString('ascii');
  if (header !== PDF_MAGIC_HEADER) {
    throw new BadRequestError('Invalid PDF file signature');
  }
}
