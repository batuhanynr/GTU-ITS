import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

vi.stubGlobal('localStorage', jsdom.window.localStorage);
