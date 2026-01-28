import { jest } from '@jest/globals';

export const mockOpenAI = {
    audio: {
        transcriptions: {
            create: jest.fn(),
        },
    },
    chat: {
        completions: {
            create: jest.fn(),
        },
    },
};

export default mockOpenAI;
