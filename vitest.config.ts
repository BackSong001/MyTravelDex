import {defineConfig} from 'vitest/config';
export default defineConfig({test:{include:['backend/tests/**/*.test.ts','frontend/tests/**/*.test.ts'],exclude:['backend/tests/feedback.test.ts','backend/tests/r2-media.test.ts','backend/tests/social-core.test.ts','backend/tests/avatar-cleanup-race.test.ts'],testTimeout:60000,hookTimeout:60000}});
