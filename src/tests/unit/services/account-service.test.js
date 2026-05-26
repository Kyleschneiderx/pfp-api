import { jest } from '@jest/globals';
import { ROLES } from '../../../constants/index.js';
import * as exceptions from '../../../exceptions/index.js';
import AccountService from '../../../services/account-service.js';

describe('AccountService', () => {
    let logger;
    let database;
    let password;
    let helper;
    let queryBuilder;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn() };
        const t = {
            commit: jest.fn().mockResolvedValue(undefined),
            rollback: jest.fn().mockResolvedValue(undefined),
            LOCK: { UPDATE: 'UPDATE' },
        };
        database = {
            query: jest.fn(),
            transaction: jest.fn().mockResolvedValue(t),
            models: {
                Users: {
                    create: jest.fn(),
                    count: jest.fn(),
                    findOne: jest.fn(),
                    findAll: jest.fn(),
                    findAndCountAll: jest.fn(),
                },
                UserAddresses: {
                    bulkCreate: jest.fn(),
                    destroy: jest.fn(),
                },
                RolePermissions: { findAll: jest.fn() },
                UserPermissions: { findAll: jest.fn(), findOrCreate: jest.fn() },
            },
        };
        password = { generate: jest.fn().mockReturnValue('hashed') };
        helper = { parseSortList: jest.fn().mockReturnValue([['id', 'DESC']]) };
        queryBuilder = {
            init: jest.fn().mockReturnThis(),
            allowedInclude: jest.fn().mockReturnValue({}),
            allowedFilter: jest.fn().mockReturnValue({}),
            allowedSearch: jest.fn().mockReturnValue({}),
            allowedPaginate: jest.fn().mockReturnValue({ limit: 50, offset: 0 }),
            paginateResult: jest.fn((v) => v),
        };
        service = new AccountService({ logger, database, password, helper, queryBuilder });
    });

    describe('create', () => {
        it('creates user account with hashed password and commits', async () => {
            const data = {
                email: 'a@b.com',
                password: 'plain',
                name: 'Alice',
                birthdate: '1990-01-01',
                contact_number: '123',
                description: 'desc',
                npi: 'npi',
                license: 'lic',
                photo: { url: 'x' },
                role_id: 1,
            };
            const created = { id: 1, email: data.email, reload: jest.fn().mockResolvedValue(undefined) };
            database.models.Users.create.mockResolvedValue(created);

            const result = await service.create(data);

            expect(password.generate).toHaveBeenCalledWith('plain');
            expect(database.models.Users.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    email: 'a@b.com',
                    password: 'hashed',
                    user_profile: expect.any(Object),
                }),
                expect.any(Object),
            );
            expect(created.reload).toHaveBeenCalled();
            expect(result).toEqual(created);
        });

        it('rolls back and throws when create fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            database.models.Users.create.mockRejectedValue(new Error('DB error'));

            await expect(service.create({ email: 'a@b.com', password: 'p', name: 'n', role_id: 1 })).rejects.toThrow(exceptions.InternalServerError);
            expect(t.rollback).toHaveBeenCalled();
        });
    });

    describe('update', () => {
        it('updates user and user_profile and commits', async () => {
            const user = {
                update: jest.fn().mockResolvedValue(undefined),
                user_profile: { update: jest.fn().mockResolvedValue(undefined) },
                reload: jest.fn().mockResolvedValue(undefined),
            };
            const data = {
                email: 'b@c.com',
                name: 'Bob',
                contact_number: '456',
                birthdate: '1995-01-01',
                description: 'd',
                npi: 'n',
                license: 'l',
                photo: {},
            };

            const result = await service.update(user, data);

            expect(user.update).toHaveBeenCalledWith({ email: 'b@c.com' }, expect.any(Object));
            expect(user.user_profile.update).toHaveBeenCalledWith(
                expect.objectContaining({ name: 'Bob', contact_number: '456' }),
                expect.any(Object),
            );
            expect(user.reload).toHaveBeenCalled();
            expect(result).toBe(user);
        });

        it('rolls back and throws when update fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            const user = { update: jest.fn().mockRejectedValue(new Error('err')), user_profile: { update: jest.fn() } };

            await expect(service.update(user, { email: 'x', name: 'y' })).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getAddresses', () => {
        it('returns provider addresses', async () => {
            const user = {
                roles: [{ role_id: ROLES.PROVIDER }],
                addresses: [{ id: 1, line1: '123 Main St' }],
                reload: jest.fn().mockResolvedValue(undefined),
            };

            const result = await service.getAddresses(user);

            expect(user.reload).toHaveBeenCalled();
            expect(result).toEqual(user.addresses);
        });

        it('rejects non-provider accounts', async () => {
            const user = {
                roles: [{ role_id: ROLES.ADMIN }],
                reload: jest.fn().mockResolvedValue(undefined),
            };

            await expect(service.getAddresses(user)).rejects.toThrow(exceptions.BadRequest);
        });
    });

    describe('updateAddresses', () => {
        it('replaces provider addresses and reloads relations', async () => {
            const user = {
                id: 42,
                roles: [{ role_id: ROLES.PROVIDER }],
                reload: jest.fn().mockResolvedValue(undefined),
            };

            const result = await service.updateAddresses(user, [
                {
                    line1: '123 Main St',
                    city: 'Dallas',
                    state: 'TX',
                    postal_code: '75001',
                    country: 'USA',
                    latitude: 32.7767,
                    longitude: -96.797,
                },
            ]);

            expect(database.models.UserAddresses.destroy).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { user_id: 42 },
                    force: true,
                }),
            );
            expect(database.models.UserAddresses.bulkCreate).toHaveBeenCalledWith(
                [
                    expect.objectContaining({
                        user_id: 42,
                        line1: '123 Main St',
                        city: 'Dallas',
                        latitude: 32.7767,
                        longitude: -96.797,
                    }),
                ],
                expect.any(Object),
            );
            expect(user.reload).toHaveBeenCalledTimes(2);
            expect(result).toEqual(user.addresses ?? []);
        });

        it('nulls derived spatial data when a coordinate is missing', async () => {
            const user = {
                id: 42,
                roles: [{ role_id: ROLES.PROVIDER }],
                reload: jest.fn().mockResolvedValue(undefined),
            };

            await service.updateAddresses(user, [
                {
                    line1: '123 Main St',
                    city: 'Dallas',
                    state: 'TX',
                    postal_code: '75001',
                    country: 'USA',
                    latitude: 32.7767,
                },
            ]);

            expect(database.models.UserAddresses.bulkCreate).toHaveBeenCalledWith(
                [
                    expect.objectContaining({
                        user_id: 42,
                        latitude: null,
                        longitude: null,
                    }),
                ],
                expect.any(Object),
            );
        });
    });

    describe('getSettings', () => {
        it('returns normalized provider settings', async () => {
            const user = {
                metadata: {
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
                roles: [{ role_id: ROLES.PROVIDER }],
                reload: jest.fn().mockResolvedValue(undefined),
            };

            const result = await service.getSettings(user);

            expect(result).toEqual({ in_person_visit: true });
        });
    });

    describe('updateSettings', () => {
        it('updates provider settings while preserving metadata', async () => {
            const user = {
                metadata: { category_id: [3] },
                roles: [{ role_id: ROLES.PROVIDER }],
                reload: jest.fn().mockResolvedValue(undefined),
                update: jest.fn().mockImplementation(async (payload) => {
                    user.metadata = payload.metadata;
                }),
            };

            const result = await service.updateSettings(user, {
                in_person_visit: true,
            });

            expect(user.update).toHaveBeenCalledWith(
                {
                    metadata: {
                        category_id: [3],
                        provider_settings: {
                            in_person_visit: true,
                        },
                    },
                },
                expect.any(Object),
            );
            expect(result).toEqual({ in_person_visit: true });
        });
    });

    describe('get', () => {
        it('returns user when found', async () => {
            const rows = { id: 1, email: 'a@b.com' };
            database.models.Users.findOne.mockResolvedValue(rows);
            queryBuilder.init.mockReturnValue({
                allowedInclude: () => ({}),
                allowedFilter: (f) => (f === 'id' ? { id: 1 } : {}),
            });

            const result = await service.get({ id: 1 });

            expect(result).toEqual(rows);
        });

        it('throws InternalServerError when findOne fails', async () => {
            queryBuilder.init.mockReturnValue({ allowedInclude: () => ({}), allowedFilter: () => ({}) });
            database.models.Users.findOne.mockRejectedValue(new Error('DB error'));

            await expect(service.get({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('getAll', () => {
        it('returns all users matching filter', async () => {
            const rows = [{ id: 1 }];
            database.models.Users.findAll.mockResolvedValue(rows);
            queryBuilder.init.mockReturnValue({
                allowedInclude: () => ({}),
                allowedFilter: () => ({}),
                allowedSearch: () => ({}),
            });

            const result = await service.getAll({});

            expect(result).toEqual(rows);
        });

        it('throws InternalServerError when findAll fails', async () => {
            queryBuilder.init.mockReturnValue({
                allowedInclude: () => ({}),
                allowedFilter: () => ({}),
                allowedSearch: () => ({}),
            });
            database.models.Users.findAll.mockRejectedValue(new Error('DB error'));

            await expect(service.getAll({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('list', () => {
        it('returns paginated list', async () => {
            const list = { data: [{ id: 1 }], page: 1, max_page: 1 };
            queryBuilder.init.mockReturnValue({
                allowedPaginate: () => ({}),
                allowedInclude: () => ({}),
                allowedFilter: () => ({}),
                allowedSearch: () => ({}),
                paginateResult: (r) => ({ ...list, ...r }),
            });
            database.models.Users.findAndCountAll.mockResolvedValue({ count: 1, rows: list.data });

            const result = await service.list({});

            expect(result).toBeDefined();
        });

        it('throws InternalServerError when findAndCountAll fails', async () => {
            queryBuilder.init.mockReturnValue({
                allowedPaginate: () => ({}),
                allowedInclude: () => ({}),
                allowedFilter: () => ({}),
                allowedSearch: () => ({}),
                paginateResult: (x) => x,
            });
            database.models.Users.findAndCountAll.mockRejectedValue(new Error('DB error'));

            await expect(service.list({})).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('changePassword', () => {
        it('updates password and commits', async () => {
            const user = { password: 'old', save: jest.fn().mockResolvedValue(undefined) };

            const result = await service.changePassword(user, 'newpass');

            expect(user.password).toBe('hashed');
            expect(password.generate).toHaveBeenCalledWith('newpass');
            expect(user.save).toHaveBeenCalled();
            expect(result).toBe(user);
        });

        it('rolls back and throws when save fails', async () => {
            const t = { commit: jest.fn(), rollback: jest.fn() };
            database.transaction.mockResolvedValue(t);
            const user = { password: 'old', save: jest.fn().mockRejectedValue(new Error('err')) };

            await expect(service.changePassword(user, 'new')).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('resetTwoFactorAuthentication', () => {
        it('clears twofa_secret and commits', async () => {
            const user = {
                encrypt_meta: { twofa_secret: { kid: '1' } },
                save: jest.fn().mockResolvedValue(undefined),
            };

            const result = await service.resetTwoFactorAuthentication(user);

            expect(user.twofa_secret).toBeNull();
            expect(user.encrypt_meta.twofa_secret).toBeUndefined();
            expect(result).toBe(user);
        });

        it('handles null encrypt_meta', async () => {
            const user = { encrypt_meta: null, save: jest.fn().mockResolvedValue(undefined) };

            const result = await service.resetTwoFactorAuthentication(user);

            expect(user.twofa_secret).toBeNull();
            expect(result).toBe(user);
        });
    });

    describe('getPermissions', () => {
        it('returns merged role and account permissions', async () => {
            const account = {
                id: 1,
                roles: [{ role_id: 2 }],
                reload: jest.fn().mockResolvedValue(undefined),
            };
            database.models.RolePermissions.findAll.mockResolvedValue([{ permission_id: 1, is_active: true, role_id: 2 }]);
            database.models.UserPermissions.findAll.mockResolvedValue([{ permission_id: 2, is_active: true, user_id: 1 }]);

            const result = await service.getPermissions(account);

            expect(account.reload).toHaveBeenCalled();
            expect(result).toHaveLength(2);
        });

        it('filters out inactive permissions', async () => {
            const account = { id: 1, roles: [{ role_id: 2 }], reload: jest.fn().mockResolvedValue(undefined) };
            database.models.RolePermissions.findAll.mockResolvedValue([{ permission_id: 1, is_active: false, role_id: 2 }]);
            database.models.UserPermissions.findAll.mockResolvedValue([]);

            const result = await service.getPermissions(account);

            expect(result).toHaveLength(0);
        });

        it('throws InternalServerError when getPermissions fails', async () => {
            const account = { reload: jest.fn().mockRejectedValue(new Error('err')) };

            await expect(service.getPermissions(account)).rejects.toThrow(exceptions.InternalServerError);
        });
    });

    describe('updatePermission', () => {
        it('creates or updates permission and returns accountPermission', async () => {
            const account = { id: 1 };
            const permission = { id: 2 };
            const created = { id: 1, permission_id: 2, is_active: true };
            database.models.UserPermissions.findOrCreate.mockResolvedValue([created, true]);

            const result = await service.updatePermission(account, permission, true);

            expect(database.models.UserPermissions.findOrCreate).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { user_id: 1, permission_id: 2 },
                    defaults: { permission_id: 2, is_active: true, user_id: 1 },
                }),
            );
            expect(result).toEqual(created);
        });

        it('updates existing permission when not created', async () => {
            const account = { id: 1 };
            const permission = { id: 2 };
            const existing = { id: 1, is_active: false, save: jest.fn().mockResolvedValue(undefined) };
            database.models.UserPermissions.findOrCreate.mockResolvedValue([existing, false]);

            await service.updatePermission(account, permission, true);

            expect(existing.is_active).toBe(true);
            expect(existing.save).toHaveBeenCalled();
        });
    });
});
