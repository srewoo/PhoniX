import { bootstrap, FullscreenButton } from '@phonix/ui';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
void bootstrap(root, { baseUrl: './', top: <div className="fs-bar"><FullscreenButton /></div> });
