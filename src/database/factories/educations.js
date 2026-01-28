export default ({ Educations }) => ({
    create: async (count = 1, options = {}) => {
        const now = new Date();
        const rows = Array.from({ length: count }, (_, i) => ({
            title: options.title || `Test Education ${i + 1}`,
            description: options.description ?? 'Short.',
            content: options.content ?? 'Content',
            status_id: options.status_id ?? 5,
            photo: options.photo ?? null,
            media_upload: options.media_upload ?? null,
            created_at: now,
            updated_at: now,
        }));

        const result = await Educations.bulkCreate(rows, { hooks: false });
        return result.length === 1 ? result[0] : result;
    },
});
