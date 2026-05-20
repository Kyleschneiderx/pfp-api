import { v7 as uuidv7 } from 'uuid';

export default ({ CustomForms }) => ({
    create: async (count = 1, options = {}) => {
        const now = new Date();
        const rows = Array.from({ length: count }, (_, i) => ({
            identifier: options.identifier ?? uuidv7(),
            name: options.name ?? (count === 1 ? 'Test Custom Form' : `Test Custom Form ${i + 1}`),
            schema: options.schema ?? { fields: [] },
            version: options.version ?? 1,
            provider_id: options.provider_id ?? null,
            created_at: now,
            updated_at: now,
        }));

        const result = await CustomForms.bulkCreate(rows);
        return result.length === 1 ? result[0] : result;
    },
});
