import bladderDiaryTimeSlotsValidation from '../../../../middlewares/validations/common/bladder-diary-time-slots.js';

const runValidation = async (body) => {
    const validations = bladderDiaryTimeSlotsValidation();
    const req = { body };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('bladderDiaryTimeSlotsValidation', () => {
    it('passes for empty time_slots', async () => {
        const errors = await runValidation({ time_slots: [] });
        expect(errors).toHaveLength(0);
    });

    it('passes for valid time in HH:mm format', async () => {
        const errors = await runValidation({
            time_slots: [{ time: '09:30', trips_to_bathroom: 1 }],
        });
        expect(errors).toHaveLength(0);
    });

    it('passes for valid time in HH:mm:ss format', async () => {
        const errors = await runValidation({
            time_slots: [{ time: '09:30:00' }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects invalid time format', async () => {
        const errors = await runValidation({
            time_slots: [{ time: '25:00' }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('rejects trips_to_bathroom when negative', async () => {
        const errors = await runValidation({
            time_slots: [{ trips_to_bathroom: -1 }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('passes for valid urine_amount values', async () => {
        const errors = await runValidation({
            time_slots: [{ urine_amount: 'sm' }, { urine_amount: 'med' }, { urine_amount: 'lg' }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects invalid urine_amount', async () => {
        const errors = await runValidation({
            time_slots: [{ urine_amount: 'invalid' }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('passes for strong_urge as yes/no/boolean', async () => {
        const errors = await runValidation({
            time_slots: [{ strong_urge: 'yes' }, { strong_urge: 'no' }, { strong_urge: true }, { strong_urge: false }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects invalid strong_urge', async () => {
        const errors = await runValidation({
            time_slots: [{ strong_urge: 'maybe' }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });
});
