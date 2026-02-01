export default {
    setupFiles: ['<rootDir>/src/configs/jest-env.js'],
    maxWorkers: 1,
    coverageReporters: ['text', 'text-summary', 'html', 'lcov'],
};
