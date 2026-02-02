import { jest } from '@jest/globals';
import pfPlanDailyContentsValidation from '../../../../middlewares/validations/common/pf-plan-daily-contents.js';

const runValidation = async (body, exerciseService, educationService, pfPlanService) => {
    const validations = pfPlanDailyContentsValidation({
        exerciseService,
        educationService,
        pfPlanService,
    });
    const req = { body: { ...body } };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('pfPlanDailyContentsValidation', () => {
    const exerciseService = {
        isExerciseExistById: jest.fn().mockResolvedValue(true),
    };
    const educationService = {
        isEducationExistById: jest.fn().mockResolvedValue(true),
    };
    const pfPlanService = {
        isPfPlanDailyContentExistById: jest.fn().mockResolvedValue(true),
    };

    it('rejects when dailies.contents is missing', async () => {
        const body = {
            dailies: [{ daily_id: 1 }],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Daily contents is required.')).toBe(true);
    });

    it('rejects when dailies.contents is empty array', async () => {
        const body = {
            dailies: [{ daily_id: 1, contents: [] }],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Daily contents should not be empty.')).toBe(true);
    });

    it('rejects when content has neither exercise_id nor education_id', async () => {
        const body = {
            dailies: [{ daily_id: 1, contents: [{}] }],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Either exercise or education is required')).toBe(true);
    });

    it('rejects when content has exercise_id but missing sets', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            exercise_id: 1,
                            reps: 10,
                            hold: 5,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Number of sets is required.')).toBe(true);
    });

    it('rejects when content has exercise_id but missing reps', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            exercise_id: 1,
                            sets: 3,
                            hold: 5,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Number of reps is required.')).toBe(true);
    });

    it('rejects when content has exercise_id but missing hold', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            exercise_id: 1,
                            sets: 3,
                            reps: 10,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'Number of hold is required.')).toBe(true);
    });

    it('rejects when content_id does not exist in pf plan daily', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            content_id: 999,
                            exercise_id: 1,
                            sets: 3,
                            reps: 10,
                            hold: 5,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        pfPlanService.isPfPlanDailyContentExistById.mockResolvedValueOnce(false);

        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);

        expect(errors.length).toBeGreaterThan(0);
        expect(errors.some((e) => e.msg === 'PF plan daily content does not exists.')).toBe(true);
    });

    it('passes when content has valid exercise', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            content_id: 1,
                            exercise_id: 1,
                            sets: 3,
                            reps: 10,
                            hold: 5,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors).toHaveLength(0);
    });

    it('passes when content has education_id only', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [{ education_id: 1 }],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors).toHaveLength(0);
    });

    it('rejects when sets is not numeric', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            content_id: 1,
                            exercise_id: 1,
                            sets: 'invalid',
                            reps: 10,
                            hold: 5,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.some((e) => e.msg === 'Sets should be numeric')).toBe(true);
    });

    it('rejects when reps is not greater than 0', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            content_id: 1,
                            exercise_id: 1,
                            sets: 3,
                            reps: 0,
                            hold: 5,
                            rest: 30,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.some((e) => e.msg === 'Reps should be greater than 0.')).toBe(true);
    });

    it('rejects when rest is missing for exercise', async () => {
        const body = {
            dailies: [
                {
                    daily_id: 1,
                    contents: [
                        {
                            content_id: 1,
                            exercise_id: 1,
                            sets: 3,
                            reps: 10,
                            hold: 5,
                        },
                    ],
                },
            ],
        };
        const errors = await runValidation(body, exerciseService, educationService, pfPlanService);
        expect(errors.some((e) => e.msg === 'Number of rest is required.')).toBe(true);
    });
});
