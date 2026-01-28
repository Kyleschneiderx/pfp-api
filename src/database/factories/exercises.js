export default ({ ExerciseCategories, Exercises }) => ({
    createCategory: async (options = {}) => {
        const [cat] = await ExerciseCategories.findOrCreate({
            where: { id: 1 },
            defaults: { value: options.value || 'Test Category' },
        });
        return cat;
    },
    create: async (count = 1, options = {}) => {
        const [category] = await ExerciseCategories.findOrCreate({
            where: { id: 1 },
            defaults: { value: 'Test Category' },
        });
        const categoryId = options.category_id ?? category.id;
        const now = new Date();
        const rows = Array.from({ length: count }, (_, i) => ({
            name: options.name || `Test Exercise ${i + 1}`,
            category_id: categoryId,
            sets: options.sets ?? 3,
            reps: options.reps ?? 10,
            rest: options.rest ?? 30,
            hold: options.hold ?? null,
            description: options.description ?? null,
            how_to: options.how_to ?? null,
            photo: options.photo ?? null,
            video: options.video ?? null,
            created_at: now,
            updated_at: now,
        }));

        const result = await Exercises.bulkCreate(rows, { hooks: false });
        return result.length === 1 ? result[0] : result;
    },
});
