import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.phonix.learn',
  appName: 'PhoniX',
  webDir: '../web/dist',
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
  server: { androidScheme: 'https' },
};

export default config;
