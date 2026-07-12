import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { RepositoryProvider, useRepos } from '@/repositories/RepositoryProvider';
import { seedDatabase } from '@/data/seed';
import { t } from '@/i18n/ro';
import { TodayPage } from '@/features/today/TodayPage';
import { ProgramsPage } from '@/features/programs/ProgramsPage';
import { PickerQuiz } from '@/features/programs/PickerQuiz';
import { LibraryPage } from '@/features/programs/LibraryPage';
import { TemplateDetail } from '@/features/programs/TemplateDetail';
import { BuilderPage } from '@/features/programs/BuilderPage';
import { ExercisesPage } from '@/features/exercises/ExercisesPage';
import { ExerciseDetail } from '@/features/exercises/ExerciseDetail';
import { ExerciseForm } from '@/features/exercises/ExerciseForm';
import { ActiveWorkoutPage } from '@/features/workout/ActiveWorkoutPage';

// Recharts is heavy — keep the Progress tab off the critical path.
const ProgressPage = lazy(() =>
  import('@/features/progress/ProgressPage').then((m) => ({ default: m.ProgressPage })),
);
import { SettingsPage } from '@/features/settings/SettingsPage';

function TabIcon({ tab }: { tab: 'today' | 'programs' | 'exercises' | 'progress' }) {
  const paths: Record<string, string> = {
    today: 'M12 8v4l3 3m6-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    programs: 'M4 6h16M4 12h16M4 18h10',
    exercises: 'M6.5 6.5v11m11-11v11M3 9v6m18-6v6M6.5 12h11',
    progress: 'M4 19l5-6 4 3 7-9',
  };
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[tab]} />
    </svg>
  );
}

function BottomNav() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/workout')) return null;
  const tabs = [
    { to: '/', key: 'today' as const, label: t.nav.today },
    { to: '/programs', key: 'programs' as const, label: t.nav.programs },
    { to: '/exercises', key: 'exercises' as const, label: t.nav.exercises },
    { to: '/progress', key: 'progress' as const, label: t.nav.progress },
  ];
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-raised/95 backdrop-blur border-t border-edge pb-[var(--safe-bottom)] z-30">
      <div className="grid grid-cols-4 max-w-lg mx-auto">
        {tabs.map((tab) => (
          <NavLink
            key={tab.key}
            to={tab.to}
            end={tab.to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 min-h-[56px] ${
                isActive ? 'text-signal' : 'text-ink-faint'
              }`
            }
          >
            <TabIcon tab={tab.key} />
            <span className="text-[10px] uppercase tracking-widest font-medium">{tab.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

function Boot({ children }: { children: ReactNode }) {
  const repos = useRepos();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    seedDatabase(repos)
      .then(() => setReady(true))
      .catch((e) => {
        console.error(e);
        setError(String(e));
      });
  }, [repos]);
  if (error) {
    return (
      <div className="p-6 pt-20 text-center">
        <p className="text-danger font-medium">{t.errors.seedFailed}</p>
        <p className="text-ink-faint text-xs mt-2 break-all">{error}</p>
      </div>
    );
  }
  if (!ready) return null;
  return <>{children}</>;
}

export default function App() {
  return (
    <RepositoryProvider>
      <HashRouter>
        <Boot>
          <div className="max-w-lg mx-auto min-h-screen pb-24">
            <Routes>
              <Route path="/" element={<TodayPage />} />
              <Route path="/programs" element={<ProgramsPage />} />
              <Route path="/programs/quiz" element={<PickerQuiz />} />
              <Route path="/programs/library" element={<LibraryPage />} />
              <Route path="/programs/template/:slug" element={<TemplateDetail />} />
              <Route path="/programs/:id" element={<BuilderPage />} />
              <Route path="/exercises" element={<ExercisesPage />} />
              <Route path="/exercises/new" element={<ExerciseForm />} />
              <Route path="/exercises/:id" element={<ExerciseDetail />} />
              <Route
                path="/progress"
                element={
                  <Suspense fallback={null}>
                    <ProgressPage />
                  </Suspense>
                }
              />
              <Route path="/workout/active" element={<ActiveWorkoutPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </div>
          <BottomNav />
        </Boot>
      </HashRouter>
    </RepositoryProvider>
  );
}
