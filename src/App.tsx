import { Suspense, lazy, useCallback, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import SplashScreen from './components/SplashScreen';
import Home from './pages/Home';
import ClassPage from './pages/ClassPage';
import NotFound from './pages/NotFound';
import { store } from './utils/storage';

// The player is the heaviest part, so it only loads when someone opens a video.
const Watch = lazy(() => import('./pages/Watch'));

const SPLASH_KEY = 'tdk:splash-seen';

export default function App() {
  const [showSplash, setShowSplash] = useState(() => store.get(SPLASH_KEY) !== '1');

  const finishSplash = useCallback(() => {
    store.set(SPLASH_KEY, '1');
    setShowSplash(false);
  }, []);

  return (
    <>
      <HashRouter>
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="class/:classId" element={<ClassPage />} />
              <Route path="watch/:classId/:partId" element={<Watch />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </HashRouter>
      {showSplash && <SplashScreen onDone={finishSplash} />}
    </>
  );
}
