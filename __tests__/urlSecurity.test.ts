import { sanitizeAssetUrl } from '../src/utils/urlSecurity';

describe('sanitizeAssetUrl', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('allows relative asset paths and HTTPS URLs', () => {
    expect(sanitizeAssetUrl('/assets/case-photo.png')).toBe('/assets/case-photo.png');
    expect(sanitizeAssetUrl('  https://cdn.example.test/img.jpg  ')).toBe(
      'https://cdn.example.test/img.jpg',
    );
  });

  it('blocks dangerous protocols, protocol-relative URLs, and invalid values', () => {
    expect(sanitizeAssetUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeAssetUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(sanitizeAssetUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeAssetUrl('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeAssetUrl('//evil.example.test/img.png')).toBeNull();
    expect(sanitizeAssetUrl('not-a-valid-url')).toBeNull();
    expect(sanitizeAssetUrl('')).toBeNull();
    expect(sanitizeAssetUrl('   ')).toBeNull();
    expect(sanitizeAssetUrl(null)).toBeNull();
    expect(sanitizeAssetUrl(undefined)).toBeNull();
  });

  it('allows http URLs in development but rejects them in production', () => {
    vi.stubEnv('PROD', false);
    expect(sanitizeAssetUrl('http://localhost:5030/img.png')).toBe('http://localhost:5030/img.png');

    vi.stubEnv('PROD', true);
    expect(sanitizeAssetUrl('http://insecure.example.test/img.png')).toBeNull();
  });
});
