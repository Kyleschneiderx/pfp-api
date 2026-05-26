import UserResource from '../../../resources/user-resource.js';

describe('UserResource', () => {
    describe('toJSON', () => {
        it('returns user data with all fields', () => {
            const userData = {
                id: 1,
                email: 'test@example.com',
                type_id: 2,
                user_type: 'patient',
                account_type_id: 1,
                account_type: 'premium',
                roles: [{ role_id: 1 }, { role_id: 2 }],
                status_id: 1,
                status: 'active',
                stripe_id: 'cus_123',
                last_login_at: '2024-01-01T00:00:00Z',
                has_answered_survey: true,
                provider_id: 100,
                can_invite: true,
                distance_km: '12.34',
                verified_at: '2024-01-01T00:00:00Z',
                created_at: '2024-01-01T00:00:00Z',
                updated_at: '2024-01-02T00:00:00Z',
                user_profile: null,
                waitlist: null,
                user_survey: null,
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.id).toBe(1);
            expect(result.email).toBe('test@example.com');
            expect(result.type_id).toBe(2);
            expect(result.user_type).toBe('patient');
            expect(result.account_type_id).toBe(1);
            expect(result.account_type).toBe('premium');
            expect(result.roles).toEqual([1, 2]);
            expect(result.status_id).toBe(1);
            expect(result.status).toBe('active');
            expect(result.stripe_id).toBe('cus_123');
            expect(result.last_login_at).toBe('2024-01-01T00:00:00Z');
            expect(result.has_answered_survey).toBe(true);
            expect(result.provider_id).toBe(100);
            expect(result.can_invite).toBe(true);
            expect(result.distance_km).toBe(12.34);
            expect(result.verified_at).toBe('2024-01-01T00:00:00Z');
            expect(result.created_at).toBe('2024-01-01T00:00:00Z');
            expect(result.updated_at).toBe('2024-01-02T00:00:00Z');
        });

        it('maps roles to role_ids', () => {
            const userData = {
                id: 1,
                email: 'test@example.com',
                roles: [{ role_id: 1 }, { role_id: 2 }, { role_id: 3 }],
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.roles).toEqual([1, 2, 3]);
        });

        it('handles undefined roles', () => {
            const userData = {
                id: 1,
                email: 'test@example.com',
                roles: undefined,
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.roles).toBeUndefined();
        });

        it('determines has_answered_survey from has_answered_survey field', () => {
            const userData = {
                id: 1,
                has_answered_survey: true,
                user_survey: null,
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.has_answered_survey).toBe(true);
        });

        it('determines has_answered_survey from user_survey when has_answered_survey is not set', () => {
            const userData = {
                id: 1,
                has_answered_survey: undefined,
                user_survey: { id: 1, answers: [] },
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.has_answered_survey).toBe(true);
        });

        it('returns false for has_answered_survey when both are falsy', () => {
            const userData = {
                id: 1,
                has_answered_survey: undefined,
                user_survey: null,
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.has_answered_survey).toBe(false);
        });

        it('determines has_joined_waitlist from waitlist presence', () => {
            const userData = {
                id: 1,
                waitlist: { id: 1 },
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.has_joined_waitlist).toBe(true);
        });

        it('returns false for has_joined_waitlist when waitlist is null', () => {
            const userData = {
                id: 1,
                waitlist: null,
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.has_joined_waitlist).toBe(false);
        });

        it('includes user_profile when present', () => {
            const userData = {
                id: 1,
                roles: [{ role_id: 3 }],
                metadata: {
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
                addresses: [
                    {
                        id: 30,
                        user_id: 1,
                        line1: '123 Main St',
                        city: 'Dallas',
                        state: 'TX',
                        postal_code: '75001',
                        country: 'USA',
                        latitude: '32.7767',
                        longitude: '-96.7970',
                    },
                ],
                user_profile: {
                    id: 10,
                    user_id: 1,
                    name: 'John Doe',
                    contact_number: '1234567890',
                    birthdate: '1990-01-01',
                    description: 'Test user',
                    npi: null,
                    license: null,
                    photo: null,
                    is_pregnant: false,
                    trimester: null,
                    given_birth_last_six_months: false,
                    months_postpartum: null,
                    gender: 'male',
                    created_at: '2024-01-01T00:00:00Z',
                    updated_at: '2024-01-01T00:00:00Z',
                },
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.user_profile).toBeDefined();
            expect(result.user_profile.toJSON().name).toBe('John Doe');
            expect(result.user_profile.toJSON().settings).toEqual({ in_person_visit: true });
            expect(result.user_profile.toJSON().addresses).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        line1: '123 Main St',
                        city: 'Dallas',
                        state: 'TX',
                        postal_code: '75001',
                        country: 'USA',
                        latitude: 32.7767,
                        longitude: -96.797,
                    }),
                ]),
            );
        });

        it('returns undefined for user_profile when not present', () => {
            const userData = {
                id: 1,
                user_profile: null,
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.user_profile).toBeUndefined();
        });

        it('does not expose provider settings for non-provider roles', () => {
            const userData = {
                id: 1,
                roles: [{ role_id: 1 }],
                metadata: {
                    provider_settings: {
                        in_person_visit: true,
                    },
                },
                user_profile: {
                    id: 10,
                    user_id: 1,
                    name: 'Admin User',
                },
            };

            const resource = new UserResource(userData);
            const result = resource.toJSON();

            expect(result.user_profile.toJSON().settings).toBeUndefined();
        });
    });

    describe('collection', () => {
        it('transforms multiple users to JSON', () => {
            const users = [
                { id: 1, email: 'user1@example.com', roles: [] },
                { id: 2, email: 'user2@example.com', roles: [] },
            ];

            const result = UserResource.collection(users);

            expect(result).toHaveLength(2);
            expect(result[0].email).toBe('user1@example.com');
            expect(result[1].email).toBe('user2@example.com');
        });

        it('returns empty array for null input', () => {
            const result = UserResource.collection(null);
            expect(result).toEqual([]);
        });

        it('returns empty array for undefined input', () => {
            const result = UserResource.collection(undefined);
            expect(result).toEqual([]);
        });
    });
});
