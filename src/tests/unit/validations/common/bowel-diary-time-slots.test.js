import bowelDiaryTimeSlotsValidation from '../../../../middlewares/validations/common/bowel-diary-time-slots.js';

const runValidation = async (body) => {
    const validations = bowelDiaryTimeSlotsValidation();
    const req = { body };
    const results = await Promise.all(validations.map((v) => v.run(req)));
    return results.flatMap((r) => r.errors);
};

describe('bowelDiaryTimeSlotsValidation', () => {
    it('passes for empty time_slots', async () => {
        const errors = await runValidation({ time_slots: [] });
        expect(errors).toHaveLength(0);
    });

    it('passes for valid time in HH:mm format', async () => {
        const errors = await runValidation({
            time_slots: [{ time: '14:00', bowel_movement: true }],
        });
        expect(errors).toHaveLength(0);
    });

    it('passes for bowel_movement as yes/no/boolean', async () => {
        const errors = await runValidation({
            time_slots: [{ bowel_movement: 'yes' }, { bowel_movement: 'no' }, { bowel_movement: true }, { bowel_movement: false }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects invalid bowel_movement', async () => {
        const errors = await runValidation({
            time_slots: [{ bowel_movement: 'maybe' }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('passes for bowel_urgency 1-3', async () => {
        const errors = await runValidation({
            time_slots: [{ bowel_urgency: 1 }, { bowel_urgency: 2 }, { bowel_urgency: 3 }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects bowel_urgency out of range', async () => {
        const errors = await runValidation({
            time_slots: [{ bowel_urgency: 0 }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('passes for stool_type 1-7 (Bristol scale)', async () => {
        const errors = await runValidation({
            time_slots: [{ stool_type: 4 }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects stool_type out of range', async () => {
        const errors = await runValidation({
            time_slots: [{ stool_type: 8 }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('passes for pains_discomfort 1-3', async () => {
        const errors = await runValidation({
            time_slots: [{ pains_discomfort: 2 }],
        });
        expect(errors).toHaveLength(0);
    });

    it('rejects invalid time format', async () => {
        const errors = await runValidation({
            time_slots: [{ time: '25:00' }],
        });
        expect(errors.length).toBeGreaterThan(0);
    });

    it('passes for valid time in HH:mm:ss format', async () => {
        const errors = await runValidation({
            time_slots: [{ time: '14:00:00' }],
        });
        expect(errors).toHaveLength(0);
    });

    it('passes when time is empty/undefined', async () => {
        const errors = await runValidation({
            time_slots: [{ bowel_movement: true }],
        });
        expect(errors).toHaveLength(0);
    });

    it('passes for bowel_urgency when empty string sanitized to undefined (optional)', async () => {
        const errors = await runValidation({
            time_slots: [{ bowel_urgency: '' }],
        });
        expect(errors).toHaveLength(0);
    });

    it('passes for food_drink_medication string', async () => {
        const errors = await runValidation({
            time_slots: [{ food_drink_medication: 'Coffee' }],
        });
        expect(errors).toHaveLength(0);
    });

    it('passes for accidents_leakage string', async () => {
        const errors = await runValidation({
            time_slots: [{ accidents_leakage: 'None' }],
        });
        expect(errors).toHaveLength(0);
    });
});
