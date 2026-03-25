import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { jest } from '@jest/globals';

const jestEnvDir = path.dirname(fileURLToPath(import.meta.url));
global.__dirname = path.resolve(jestEnvDir, '..');

dotenv.config({ path: path.resolve(jestEnvDir, '../../.env.testing'), override: true });

process.env.LOGIN_RATE_LIMIT_MAX = process.env.LOGIN_RATE_LIMIT_MAX || '10000';

process.env.APP_ENV = 'local';

jest.setTimeout(1_000 * 300); // 20 seconds
