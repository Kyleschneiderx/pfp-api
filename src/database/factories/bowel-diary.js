export default ({ BowelDiaryEntries }) => ({
    create: async (count = 1, options = {}) => {
        const now = new Date();
        const defaultSlots = options.time_slots ?? [];
        const rows = Array.from({ length: count }, (_, i) => ({
            user_id: options.user_id,
            diary_date: options.diary_date ?? new Date(now.getTime() + i * 86400000),
            woke_up_at: options.woke_up_at ?? null,
            went_to_sleep_at: options.went_to_sleep_at ?? null,
            time_slots: JSON.stringify(Array.isArray(defaultSlots) ? defaultSlots : []),
            encrypt_meta: options.encrypt_meta ?? {},
            created_at: now,
            updated_at: now,
        }));

        const result = await BowelDiaryEntries.bulkCreate(rows, { hooks: false });
        return result.length === 1 ? result[0] : result;
    },
});
