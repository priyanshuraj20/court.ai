import { describe, expect, it } from 'vitest';
import { validateAudioUpload } from '../../src/modules/transcripts/audio.validation.js';

describe('Hearing Audio Upload Validation', () => {
  it('accepts valid MP3 (ID3) audio upload', () => {
    const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(64)]);
    const res = validateAudioUpload({
      originalname: 'hearing.mp3',
      mimetype: 'audio/mpeg',
      size: mp3.length,
      buffer: mp3,
      maxBytes: 10 * 1024 * 1024,
    });
    expect(res.extension).toBe('.mp3');
    expect(res.normalizedMime).toBe('audio/mpeg');
  });

  it('accepts valid WAV (RIFF) audio upload', () => {
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(64)]);
    const res = validateAudioUpload({
      originalname: 'hearing.wav',
      mimetype: 'audio/wav',
      size: wav.length,
      buffer: wav,
      maxBytes: 10 * 1024 * 1024,
    });
    expect(res.extension).toBe('.wav');
  });

  it('rejects mismatched magic bytes (e.g. text disguised as .mp3)', () => {
    const fake = Buffer.from('not an mp3 audio file');
    expect(() =>
      validateAudioUpload({
        originalname: 'fake.mp3',
        mimetype: 'audio/mpeg',
        size: fake.length,
        buffer: fake,
        maxBytes: 10 * 1024 * 1024,
      }),
    ).toThrow(/format/i);
  });

  it('rejects unsupported file extension', () => {
    const buf = Buffer.from('%PDF-1.4');
    expect(() =>
      validateAudioUpload({
        originalname: 'doc.pdf',
        mimetype: 'audio/mpeg',
        size: buf.length,
        buffer: buf,
        maxBytes: 10 * 1024 * 1024,
      }),
    ).toThrow(/extension/i);
  });
});
