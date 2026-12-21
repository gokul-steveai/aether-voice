import { describe, expect, it } from 'vitest';

import { toSafeHttpUrl } from '@/lib/url';

describe('toSafeHttpUrl', () => {
  it('allows http and https URLs', () => {
    expect(toSafeHttpUrl('https://example.com/docs?q=1')).toBe(
      'https://example.com/docs?q=1'
    );
    expect(toSafeHttpUrl('http://localhost:8000/api')).toBe(
      'http://localhost:8000/api'
    );
  });

  it('blocks dangerous or invalid URLs', () => {
    expect(toSafeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(
      toSafeHttpUrl('data:text/html,<script>alert(1)</script>')
    ).toBeNull();
    expect(toSafeHttpUrl('vbscript:msgbox(1)')).toBeNull();
    expect(toSafeHttpUrl('not a url')).toBeNull();
    expect(toSafeHttpUrl(null)).toBeNull();
    expect(toSafeHttpUrl(undefined)).toBeNull();
  });
});
