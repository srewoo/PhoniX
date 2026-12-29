import { useEffect } from 'react';
import { Button } from './components/Button';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StorageNotice } from './components/StorageNotice';
import { useApp, useDeps, useStoreApi } from './state/AppProvider';
import { resetScreen } from './state/selectors';
import { Onboarding } from './screens/Onboarding';
import { ProfilePicker } from './screens/ProfilePicker';
import { WorldMap } from './screens/WorldMap';
import { RestScreen } from './screens/RestScreen';
import { LessonScreen } from './screens/LessonScreen';
import { RewardScreen } from './screens/RewardScreen';
import { GardenScreen } from './screens/GardenScreen';
import { OwlWardrobe } from './screens/OwlWardrobe';
import { StickerBook } from './screens/StickerBook';
import { StorybookReader } from './screens/StorybookReader';
import { Placement } from './screens/Placement';
import { ParentArea } from './screens/parent/ParentArea';
import { WordFinder } from './screens/WordFinder';
import { useWordLink } from './state/useWordLink';
import { MemoryGarden } from './games/memory/MemoryGarden';
import './styles/base.css';

function FailedScreen() {
  const init = useApp((s) => s.init);
  return (
    <main className="screen screen--centre">
      <p>Something went wrong opening your adventure. Your progress is safe.</p>
      <Button variant="primary" onClick={() => void init()}>Try again</Button>
    </main>
  );
}

function Current() {
  const screen = useApp((s) => s.screen);
  switch (screen.name) {
    case 'loading': return <main className="screen screen--centre" aria-busy="true"><p>Opening your adventure</p></main>;
    case 'lesson-loading': return <main className="screen screen--centre" aria-busy="true"><p>Getting your lesson ready</p></main>;
    case 'failed': return <FailedScreen />;
    case 'onboarding': return <Onboarding />;
    case 'profiles': return <ProfilePicker />;
    case 'map': return <WorldMap />;
    case 'rest': return <RestScreen />;
    case 'lesson': return <LessonScreen />;
    case 'reward': return <RewardScreen />;
    case 'memory': return <MemoryGarden />;
    case 'garden': return <GardenScreen />;
    case 'wardrobe': return <OwlWardrobe />;
    case 'stickers': return <StickerBook />;
    case 'story': return <StorybookReader worldId={screen.worldId} />;
    case 'placement': return <Placement />;
    case 'word': return <WordFinder word={screen.word} />;
    case 'parent': return <ParentArea />;
  }
}

export function App() {
  const init = useApp((s) => s.init);
  const go = useApp((s) => s.go);
  const store = useStoreApi();
  const { diagnostics } = useDeps();
  useEffect(() => { void init(); }, [init]);
  useWordLink(store);
  return (
    <ErrorBoundary diagnostics={diagnostics} onReset={() => go(resetScreen(store.getState()))}>
      <StorageNotice />
      <Current />
    </ErrorBoundary>
  );
}
