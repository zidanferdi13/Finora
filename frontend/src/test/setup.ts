import type {} from '@testing-library/jest-dom/vitest'; // types only; matchers are registered below
import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, expect } from 'vitest';

// Register matchers on the `expect` this file imports. The '@testing-library/jest-dom/vitest' side-effect import left
// them unregistered in multi-file runs ("Invalid Chai property"); root cause not found, this form was reliable.
expect.extend(matchers);

// jsdom + MUI is slow on small ARM hosts; generous async timeouts avoid false failures.
configure({ asyncUtilTimeout: 8000 });
afterEach(() => cleanup());

// Default viewport = mobile (no min-width query matches). Tests may override window.matchMedia for desktop.
export const mockViewport = (desktop: boolean) =>
  Object.defineProperty(window, 'matchMedia', {
    configurable: true, writable: true,
    value: (query: string) => ({
      matches: desktop && /min-width/.test(query), media: query, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    }),
  });
mockViewport(false);
