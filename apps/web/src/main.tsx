import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { bootstrap } from '@phonix/ui';
import { nativeSave } from './nativeSave';
import { startOffline } from './offline';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const native = Capacitor.isNativePlatform();

void bootstrap(root, { baseUrl: './', ...(native ? { saveFile: nativeSave } : {}) }).then(({ store }) => {
  if (native) {
    void CapApp.addListener('backButton', () => {
      if (store.getState().back() === 'exit') void CapApp.exitApp();
    });
  } else if (import.meta.env.PROD) {
    startOffline(store.getState().household.accent).catch((e: unknown) => console.error('PhoniX could not prepare for offline use', e));
  }
}).catch((e: unknown) => {
  console.error('PhoniX failed to start', e);
});
