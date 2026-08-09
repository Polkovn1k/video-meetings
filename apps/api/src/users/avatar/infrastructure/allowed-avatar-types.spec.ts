import { isAllowedAvatarFile, MAX_AVATAR_SIZE_BYTES } from './allowed-avatar-types';

describe('isAllowedAvatarFile', () => {
  it.each([
    ['avatar.jpg', 'image/jpeg'],
    ['avatar.jpeg', 'image/jpeg'],
    ['avatar.png', 'image/png'],
    ['avatar.webp', 'image/webp'],
  ])('accepts %s with mimetype %s', (originalName, mimeType) => {
    expect(isAllowedAvatarFile(originalName, mimeType)).toBe(true);
  });

  it('rejects an unsupported extension', () => {
    expect(isAllowedAvatarFile('avatar.gif', 'image/gif')).toBe(false);
  });

  it('rejects a mismatched mimetype for an allowed extension', () => {
    expect(isAllowedAvatarFile('avatar.png', 'image/jpeg')).toBe(false);
  });

  it('rejects a disguised file (allowed extension, unrelated mimetype)', () => {
    expect(isAllowedAvatarFile('malware.png', 'application/x-msdownload')).toBe(false);
  });
});

describe('MAX_AVATAR_SIZE_BYTES', () => {
  it('is 5 MB', () => {
    expect(MAX_AVATAR_SIZE_BYTES).toBe(5 * 1024 * 1024);
  });
});
