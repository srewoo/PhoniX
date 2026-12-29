import { describe, expect, it } from 'vitest';
import manifest from '../manifest.json';

describe('extension manifest', () => {
  it('is MV3 and requests no permissions', () => {
    expect(manifest.manifest_version).toBe(3);
    expect(manifest).not.toHaveProperty('permissions');
    expect(manifest).not.toHaveProperty('host_permissions');
    expect(manifest).not.toHaveProperty('content_scripts');
  });
  it('has no popup: the toolbar click is handled by the service worker', () => {
    expect(manifest.action).not.toHaveProperty('default_popup');
    expect(manifest.action.default_title).toBe('PhoniX');
    expect(manifest.background.service_worker).toBe('sw.js');
  });
  it('adds a shortcut and an address bar keyword, neither of which needs a permission', () => {
    expect(manifest.commands).toHaveProperty('_execute_action');
    expect(manifest.omnibox.keyword).toBe('phonix');
  });
  it('locks down the extension page CSP with default-src self (spec section 11)', () => {
    const directives = manifest.content_security_policy.extension_pages.split(';').map((d) => d.trim());
    expect(directives[0]).toBe("default-src 'self'");
    expect(directives).toContain("script-src 'self'");
    expect(directives).toContain("object-src 'none'");
    expect(directives).toContain("connect-src 'self'");
    expect(manifest.content_security_policy.extension_pages).not.toMatch(/unsafe-eval|https?:|\*/);
  });
});
