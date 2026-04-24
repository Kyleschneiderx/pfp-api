import { jest } from '@jest/globals';
import MailingListService from '../../../services/mailing-list-service.js';
import { USER_ACCOUNT_TYPE_ID, PREMIUM_USER_TYPE_ID, SENDGRID_LIST_PFP_PAYING_USER } from '../../../constants/index.js';

describe('MailingListService', () => {
    let logger;
    let database;
    let sendgrid;
    let service;

    beforeEach(() => {
        jest.clearAllMocks();
        logger = { error: jest.fn(), warn: jest.fn() };
        database = {
            models: {
                Users: {
                    findOne: jest.fn(),
                    findAll: jest.fn(),
                },
                SurveyQuestionGroups: {
                    findAll: jest.fn().mockResolvedValue([]),
                },
            },
        };
        sendgrid = {
            isConfigured: jest.fn(() => true),
            findListIdByName: jest.fn(),
            createList: jest.fn(),
            upsertContacts: jest.fn(),
            getImportJobStatus: jest.fn(),
            getContactsByEmail: jest.fn(),
            removeContactsFromList: jest.fn(),
        };
        service = new MailingListService({ logger, database, sendgrid });
        jest.spyOn(service, '_canProceedAction').mockReturnValue(true);
    });

    describe('syncEndUserMarketingListsByType', () => {
        it('returns early when user is not USER account type', async () => {
            database.models.Users.findOne.mockResolvedValue({
                id: 1,
                email: 'a@b.com',
                account_type_id: 1,
                type_id: 1,
                sendgrid_id: null,
                user_profile: {},
                metadata: {},
            });

            await service.syncEndUserMarketingListsByType(1);

            expect(sendgrid.upsertContacts).not.toHaveBeenCalled();
        });

        it('upserts to main list only for any end user regardless of type', async () => {
            const mockUser = {
                id: 1,
                email: 'a@b.com',
                account_type_id: USER_ACCOUNT_TYPE_ID,
                type_id: 1,
                sendgrid_id: null,
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findOne.mockResolvedValue(mockUser);
            sendgrid.findListIdByName.mockResolvedValue('list-main');
            sendgrid.upsertContacts.mockResolvedValue({ job_id: null });

            await service.syncEndUserMarketingListsByType(1);

            expect(sendgrid.upsertContacts).toHaveBeenCalledWith(
                expect.objectContaining({
                    list_ids: ['list-main'],
                }),
            );
            expect(sendgrid.removeContactsFromList).not.toHaveBeenCalled();
        });

        it('upserts to main list only for premium user as well', async () => {
            const mockUser = {
                id: 2,
                email: 'p@b.com',
                account_type_id: USER_ACCOUNT_TYPE_ID,
                type_id: PREMIUM_USER_TYPE_ID,
                sendgrid_id: 'cid-2',
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findOne.mockResolvedValue(mockUser);
            sendgrid.findListIdByName.mockResolvedValue('list-main');
            sendgrid.upsertContacts.mockResolvedValue({});

            await service.syncEndUserMarketingListsByType(2);

            expect(sendgrid.upsertContacts).toHaveBeenCalledWith(
                expect.objectContaining({
                    list_ids: ['list-main'],
                }),
            );
            expect(sendgrid.removeContactsFromList).not.toHaveBeenCalled();
        });
    });

    describe('addContactToPayingUserList', () => {
        it('returns early when user is not found', async () => {
            database.models.Users.findOne.mockResolvedValue(null);

            await service.addContactToPayingUserList(99);

            expect(sendgrid.upsertContacts).not.toHaveBeenCalled();
        });

        it('returns early when user is not USER account type', async () => {
            database.models.Users.findOne.mockResolvedValue({
                id: 1,
                email: 'admin@b.com',
                account_type_id: 2,
                user_profile: {},
                metadata: {},
            });

            await service.addContactToPayingUserList(1);

            expect(sendgrid.upsertContacts).not.toHaveBeenCalled();
        });

        it('logs error and returns when paying list id is missing', async () => {
            database.models.Users.findOne.mockResolvedValue({
                id: 1,
                email: 'u@b.com',
                account_type_id: USER_ACCOUNT_TYPE_ID,
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            });
            sendgrid.findListIdByName.mockResolvedValue(null);

            await service.addContactToPayingUserList(1);

            expect(logger.error).toHaveBeenCalled();
            expect(sendgrid.upsertContacts).not.toHaveBeenCalled();
        });

        it('upserts contact to only the paying user list', async () => {
            const mockUser = {
                id: 1,
                email: 'u@b.com',
                account_type_id: USER_ACCOUNT_TYPE_ID,
                type_id: PREMIUM_USER_TYPE_ID,
                sendgrid_id: null,
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findOne.mockResolvedValue(mockUser);
            sendgrid.findListIdByName.mockImplementation((name) => {
                if (name === SENDGRID_LIST_PFP_PAYING_USER) return Promise.resolve('list-paying');
                return Promise.resolve(null);
            });
            sendgrid.upsertContacts.mockResolvedValue({});

            await service.addContactToPayingUserList(1);

            expect(sendgrid.upsertContacts).toHaveBeenCalledWith(
                expect.objectContaining({
                    list_ids: ['list-paying'],
                }),
            );
        });
    });

    describe('processPendingSendgridImportJobs', () => {
        it('does nothing when SendGrid is not configured', async () => {
            sendgrid.isConfigured.mockReturnValue(false);

            await service.processPendingSendgridImportJobs();

            expect(database.models.Users.findAll).not.toHaveBeenCalled();
        });

        it('skips save when job is pending', async () => {
            const mockUser = {
                id: 1,
                email: 'A@b.com',
                sendgrid_job_id: 'j1',
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findAll.mockResolvedValue([mockUser]);
            sendgrid.getImportJobStatus.mockResolvedValue({ status: 'pending' });

            await service.processPendingSendgridImportJobs();

            expect(mockUser.save).not.toHaveBeenCalled();
        });

        it('sets sendgrid_id and clears job when completed and contact found', async () => {
            const mockUser = {
                id: 1,
                email: 'A@b.com',
                sendgrid_job_id: 'j1',
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findAll.mockResolvedValue([mockUser]);
            sendgrid.getImportJobStatus.mockResolvedValue({ status: 'completed' });
            sendgrid.getContactsByEmail.mockResolvedValue({ 'a@b.com': 'contact-id-1' });
            database.models.Users.findOne.mockResolvedValue({
                id: 1,
                email: 'a@b.com',
                account_type_id: USER_ACCOUNT_TYPE_ID,
                type_id: 1,
                sendgrid_id: 'contact-id-1',
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            });
            sendgrid.findListIdByName.mockResolvedValue('list-main');
            sendgrid.upsertContacts.mockResolvedValue({});

            await service.processPendingSendgridImportJobs();

            expect(mockUser.sendgrid_id).toBe('contact-id-1');
            expect(mockUser.sendgrid_job_id).toBeNull();
            expect(mockUser.save).toHaveBeenCalled();
        });

        it('clears job when completed but contact missing', async () => {
            const mockUser = {
                id: 1,
                email: 'A@b.com',
                sendgrid_job_id: 'j1',
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findAll.mockResolvedValue([mockUser]);
            sendgrid.getImportJobStatus.mockResolvedValue({ status: 'completed' });
            sendgrid.getContactsByEmail.mockResolvedValue({ 'a@b.com': null });

            await service.processPendingSendgridImportJobs();

            expect(mockUser.sendgrid_job_id).toBeNull();
            expect(mockUser.save).toHaveBeenCalled();
            expect(logger.error).toHaveBeenCalled();
        });

        it('clears job on failed status', async () => {
            const mockUser = {
                id: 1,
                email: 'a@b.com',
                sendgrid_job_id: 'j1',
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findAll.mockResolvedValue([mockUser]);
            sendgrid.getImportJobStatus.mockResolvedValue({ status: 'failed', results: { errored_count: 1 } });

            await service.processPendingSendgridImportJobs();

            expect(mockUser.sendgrid_job_id).toBeNull();
            expect(mockUser.save).toHaveBeenCalled();
            expect(logger.error).toHaveBeenCalled();
        });
    });
});
