import { createContext } from 'react';
import type { RegisteredApp } from './registeredApp';

/** Every app in this build, for the hub's own admin screens. Sub-apps can't reach it. */
export const AllAppsContext = createContext<RegisteredApp[]>([]);
