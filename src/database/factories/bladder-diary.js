export default ({ BladderDiaryEntries }) => ({
    create: async (count = 1, options = {}) => {
        const now = new Date();
        const defaultSlots = options.time_slots ?? [];
        const rows = Array.from({ length: count }, (_, i) => ({
            user_id: options.user_id,
            diary_date: options.diary_date ?? new Date(now.getTime() + i * 86400000),
            time_slots: JSON.stringify(Array.isArray(defaultSlots) ? defaultSlots : []),
            pads_used: options.pads_used ?? null,
            diapers_used: options.diapers_used ?? null,
            encrypt_meta: options.encrypt_meta ?? {},
            created_at: now,
            updated_at: now,
        }));

        const result = await BladderDiaryEntries.bulkCreate(rows, { hooks: false });
        return result.length === 1 ? result[0] : result;
    },
});
