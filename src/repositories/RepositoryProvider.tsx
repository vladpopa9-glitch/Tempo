import { createContext, useContext, type ReactNode } from 'react';
import type { Repositories } from './interfaces';
import { dexieRepositories } from './dexie';

const RepositoryContext = createContext<Repositories>(dexieRepositories);

export function RepositoryProvider({ repos, children }: { repos?: Repositories; children: ReactNode }) {
  return <RepositoryContext.Provider value={repos ?? dexieRepositories}>{children}</RepositoryContext.Provider>;
}

export function useRepos(): Repositories {
  return useContext(RepositoryContext);
}
