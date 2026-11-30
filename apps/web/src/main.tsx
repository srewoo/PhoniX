import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { bootstrap } from '@phonix/ui';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

void bootstrap(root, { baseUrl: './' }).then(({ store }) => {
  if (Capacitor.isNativePlatform()) {
    void CapApp.addListener('backButton', () => {
      if (store.getState().back() === 'exit') void CapApp.exitApp();
    });
  }
}).catch((e: unknown) => {
  console.error('PhoniX failed to start', e);
});
