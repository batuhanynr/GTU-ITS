import type { User } from './models';
import { createContext } from 'react';

export const CurrentUser = createContext<User | null>(null);
