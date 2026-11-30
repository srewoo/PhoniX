import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const main = fileURLToPath(new URL('../android/app/src/main/', import.meta.url));
const manifest = readFileSync(`${main}AndroidManifest.xml`, 'utf8');
const rules = readFileSync(`${main}res/xml/data_extraction_rules.xml`, 'utf8');
const section = (name: string) => rules.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? '';

describe('Android privacy configuration (spec section 11)', () => {
  it('turns off backup and points at the data extraction rules', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).toContain('android:fullBackupContent="false"');
    expect(manifest).toContain('android:dataExtractionRules="@xml/data_extraction_rules"');
    expect(manifest).not.toContain('android.permission.INTERNET');
  });
  it('excludes every app storage domain from cloud backup and device transfer', () => {
    for (const name of ['cloud-backup', 'device-transfer']) {
      const body = section(name);
      for (const domain of ['root', 'file', 'database', 'sharedpref', 'device_root', 'device_file', 'device_database']) {
        expect(body, `${name} ${domain}`).toContain(`<exclude domain="${domain}" path="." />`);
      }
      expect(body).not.toContain('<include');
    }
  });
});
