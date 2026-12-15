import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom + MUI is slow on small ARM hosts; generous async timeouts avoid false failures.
configure({ asyncUtilTimeout: 8000 });
afterEach(() => cleanup());
