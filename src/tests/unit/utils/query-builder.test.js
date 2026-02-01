import { Op } from 'sequelize';
import QueryBuilder from '../../../utils/query-builder.js';

describe('QueryBuilder', () => {
    describe('allowedFilter', () => {
        it('returns empty object when field not in filter', () => {
            const qb = QueryBuilder.init({});
            expect(qb.allowedFilter('user_id')).toEqual({});
        });
        it('returns eq condition for simple field', () => {
            const qb = QueryBuilder.init({ user_id: 5 });
            expect(qb.allowedFilter('user_id')).toEqual({ user_id: 5 });
        });
        it('supports object config with field and column', () => {
            const qb = QueryBuilder.init({ user_id: 10 });
            expect(qb.allowedFilter({ field: 'user_id', column: 'userId' })).toEqual({ userId: 10 });
        });
        it('returns empty when object field not in filter', () => {
            const qb = QueryBuilder.init({});
            expect(qb.allowedFilter({ field: 'user_id' })).toEqual({});
        });
    });

    describe('allowedPaginate', () => {
        it('uses default page 1 and 50 items', () => {
            const qb = QueryBuilder.init({});
            expect(qb.allowedPaginate()).toEqual({ limit: 50, offset: 0 });
        });
        it('uses custom page and items', () => {
            const qb = QueryBuilder.init({ page: 2, page_items: 20 });
            expect(qb.allowedPaginate()).toEqual({ limit: 20, offset: 20 });
        });
    });

    describe('allowedSort', () => {
        it('returns default id DESC when no sort', () => {
            const qb = QueryBuilder.init({});
            expect(qb.allowedSort(['id', 'diary_date'])).toEqual({ order: [['id', 'DESC']] });
        });
        it('returns default when sort array empty', () => {
            const qb = QueryBuilder.init({ sort: [] });
            expect(qb.allowedSort(['id'])).toEqual({ order: [['id', 'DESC']] });
        });
        it('maps sort field to order', () => {
            const qb = QueryBuilder.init({ sort: [['diary_date', 'ASC']] });
            expect(qb.allowedSort(['id', 'diary_date'])).toEqual({ order: [['diary_date', 'ASC']] });
        });
        it('filters out unknown sort fields', () => {
            const qb = QueryBuilder.init({
                sort: [
                    ['unknown', 'ASC'],
                    ['id', 'DESC'],
                ],
            });
            expect(qb.allowedSort(['id'])).toEqual({ order: [['id', 'DESC']] });
        });
        it('returns default when all sort fields are unknown', () => {
            const qb = QueryBuilder.init({
                sort: [
                    ['unknown1', 'ASC'],
                    ['unknown2', 'DESC'],
                ],
            });
            expect(qb.allowedSort(['id'])).toEqual({ order: [['id', 'DESC']] });
        });
    });

    describe('paginateMetadata', () => {
        it('calculates max_page from count', () => {
            const qb = QueryBuilder.init({ page: 1, page_items: 10 });
            expect(qb.paginateMetadata(25)).toEqual({
                page: 1,
                page_items: 10,
                max_page: 3,
            });
        });
        it('returns max_page 0 when count is 0', () => {
            const qb = QueryBuilder.init({});
            expect(qb.paginateMetadata(0)).toEqual({
                page: 1,
                page_items: 50,
                max_page: 0,
            });
        });
    });

    describe('paginateResult', () => {
        it('combines data with metadata', () => {
            const qb = QueryBuilder.init({ page: 1, page_items: 10 });
            const result = qb.paginateResult({ count: 5, rows: [{ id: 1 }, { id: 2 }] });
            expect(result).toMatchObject({
                data: [{ id: 1 }, { id: 2 }],
                page: 1,
                page_items: 10,
                max_page: 1,
            });
        });
    });

    describe('allowedInclude', () => {
        it('returns include when filter has include', () => {
            const qb = QueryBuilder.init({ include: ['user_profile'] });
            const result = qb.allowedInclude(['user_profile', 'roles']);
            expect(result.include).toHaveLength(1);
            expect(result.include[0]).toEqual({ association: 'user_profile' });
        });
        it('filters to allowed includes only', () => {
            const qb = QueryBuilder.init({ include: ['user_profile', 'unknown'] });
            const result = qb.allowedInclude(['user_profile']);
            expect(result.include).toHaveLength(1);
        });
        it('returns include false when no include in filter', () => {
            const qb = QueryBuilder.init({});
            const result = qb.allowedInclude(['user_profile']);
            expect(result.include).toBe(false);
        });
    });

    describe('allowedSearch', () => {
        it('returns Op.or when search in filter', () => {
            const qb = QueryBuilder.init({ search: 'john' });
            const result = qb.allowedSearch(['name', 'email']);
            expect(Object.getOwnPropertySymbols(result).length).toBe(1);
            const orCondition = result[Object.getOwnPropertySymbols(result)[0]];
            expect(orCondition).toHaveLength(2);
        });
        it('returns empty when no search', () => {
            const qb = QueryBuilder.init({});
            const result = qb.allowedSearch(['name']);
            expect(result).toEqual({});
        });
    });

    describe('allowedFilter with op', () => {
        it('supports field with op', () => {
            const qb = QueryBuilder.init({ created_at: '2024-01-01' });
            const result = qb.allowedFilter({ field: 'created_at', op: 'gte' });
            expect(result).toHaveProperty('created_at');
            expect(result.created_at[Op.gte]).toBe('2024-01-01');
        });
    });
});
