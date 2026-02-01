import { jest } from '@jest/globals';

const mockCreate = jest.fn();
const mockOpenAI = jest.fn().mockImplementation(() => ({
    chat: {
        completions: {
            create: mockCreate,
        },
    },
}));

jest.unstable_mockModule('openai', () => ({
    default: mockOpenAI,
}));

jest.unstable_mockModule('./open-router.js', () => ({
    default: {
        baseUrl: 'https://openrouter.ai/api/v1',
        apiKey: 'test-api-key',
        model: 'test-model',
    },
}));

const { openAiChat } = await import('../../../common/open-router/index.js');

describe('open-router openAiChat', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('calls chat.completions.create with messages and default options', async () => {
        mockCreate.mockResolvedValue({ choices: [{ message: { content: 'Hi' } }] });

        const messages = [{ role: 'user', content: 'Hello' }];
        const result = await openAiChat(messages);

        expect(mockCreate).toHaveBeenCalledWith(
            expect.objectContaining({
                messages,
                model: 'test-model',
                temperature: 1,
                max_completion_tokens: 20000,
            }),
        );
        expect(result).toEqual({ choices: [{ message: { content: 'Hi' } }] });
    });

    it('applies default temperature and max_completion_tokens after caller options', async () => {
        mockCreate.mockResolvedValue({});

        await openAiChat([{ role: 'user', content: 'Hi' }], { temperature: 0.5, top_p: 0.9 });

        expect(mockCreate).toHaveBeenCalledWith(
            expect.objectContaining({
                temperature: 1,
                max_completion_tokens: 20000,
                top_p: 0.9,
            }),
        );
    });
});
