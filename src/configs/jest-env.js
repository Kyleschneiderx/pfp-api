/* eslint-disable node/no-unpublished-import */
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { jest } from '@jest/globals';

const jestEnvDir = path.dirname(fileURLToPath(import.meta.url));
global.__dirname = path.resolve(jestEnvDir, '..');

dotenv.config({ path: path.resolve(jestEnvDir, '../../.env.testing'), override: true });

process.env.APP_ENV = 'local';

jest.setTimeout(1_000 * 300); // 20 seconds
