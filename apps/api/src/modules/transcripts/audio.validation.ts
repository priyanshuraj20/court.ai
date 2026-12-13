import path from 'node:path';
import { BadRequestError } from '../../utils/errors.js';

const ALLOWED_AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a', '.ogg', '.webm']);
const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/webm',
  'video/webm',
]);

function hasValidAudioSignature(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return false;
  if (ext === '.mp3') {
    const b0 = buf[0] ?? 0;
    const b1 = buf[1] ?? 0;
    const b2 = buf[2] ?? 0;
    const isId3 = b0 === 0x49 && b1 === 0x44 && b2 === 0x33;
    const isFrameSync = b0 === 0xff && (b1 & 0xe0) === 0xe0;
    return isId3 || isFrameSync;
  }
  if (ext === '.wav') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF';
  }
  if (ext === '.m4a') {
    return buf.length >= 8 && buf.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (ext === '.ogg') {
    return buf.subarray(0, 4).toString('ascii') === 'OggS';
  }
  if (ext === '.webm') {
    return buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3;
  }
  return false;
}

export function validateAudioUpload(params: {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
  maxBytes: number;
}): { extension: string; normalizedMime: string } {
  const ext = path.extname(params.originalname).toLowerCase();
  if (!ALLOWED_AUDIO_EXTENSIONS.has(ext)) {
    throw new BadRequestError('Unsupported audio file extension. Allowed: .mp3, .wav, .m4a, .ogg, .webm');
  }

  const normalizedMime = (params.mimetype.toLowerCase().split(';')[0] ?? '').trim();
  if (!ALLOWED_AUDIO_MIMES.has(normalizedMime)) {
    throw new BadRequestError('Unsupported audio MIME type.');
  }

  if (params.size <= 0 || params.buffer.length <= 0) {
    throw new BadRequestError('Uploaded audio file is empty.');
  }

  if (params.size > params.maxBytes) {
    throw new BadRequestError(
      `Audio file exceeds maximum upload size of ${Math.round(params.maxBytes / (1024 * 1024))} MB.`,
    );
  }

  if (!hasValidAudioSignature(params.buffer, ext)) {
    throw new BadRequestError('Audio file content does not match its declared format.');
  }

  return { extension: ext, normalizedMime };
}
