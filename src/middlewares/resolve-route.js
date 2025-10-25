export default (resourceResolver, method, ...fields) =>
    async (req, res, next) => {
        const resources = await Promise.all(fields.map((field) => resourceResolver[field](req)));
        try {
            await method({ req, res, next, ...(fields && Object.fromEntries(resources)) });
        } catch (err) {
            next(err);
        }
    };
