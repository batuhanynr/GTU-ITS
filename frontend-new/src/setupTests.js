import '@testing-library/jest-dom/vitest';
import { vi } from 'vitest';

vi.stubGlobal('localStorage', jsdom.window.localStorage);

// jsdom hides popovers and has no showPopover.
HTMLElement.prototype.showPopover = function () { this.style.display = 'block'; };
