import { jest } from '@jest/globals';
import MailingListService from '../../../services/mailing-list-service.js';
import { USER_ACCOUNT_TYPE_ID, PREMIUM_USER_TYPE_ID } from '../../../constants/index.js';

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

        it('upserts main + paywall lists for free user and removes from paying when contact id known', async () => {
            const mockUser = {
                id: 1,
                email: 'a@b.com',
                account_type_id: USER_ACCOUNT_TYPE_ID,
                type_id: 1,
                sendgrid_id: 'cid-1',
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findOne.mockResolvedValue(mockUser);
            sendgrid.findListIdByName.mockImplementation((name) => {
                if (name.includes('Pelvic Floor Pro Users')) return Promise.resolve('list-main');
                if (name.includes('Paywall')) return Promise.resolve('list-paywall');
                if (name.includes('PFP Paying')) return Promise.resolve('list-paying');
                return Promise.resolve(null);
            });
            sendgrid.upsertContacts.mockResolvedValue({ job_id: null });

            await service.syncEndUserMarketingListsByType(1);

            expect(sendgrid.upsertContacts).toHaveBeenCalledWith(
                expect.objectContaining({
                    list_ids: ['list-main', 'list-paywall'],
                }),
            );
            expect(sendgrid.removeContactsFromList).toHaveBeenCalledWith('list-paying', ['cid-1']);
        });

        it('upserts main + paying lists for premium user and removes from paywall when contact id known', async () => {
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
            sendgrid.findListIdByName.mockImplementation((name) => {
                if (name.includes('Pelvic Floor Pro Users')) return Promise.resolve('list-main');
                if (name.includes('Paywall')) return Promise.resolve('list-paywall');
                if (name.includes('PFP Paying')) return Promise.resolve('list-paying');
                return Promise.resolve(null);
            });
            sendgrid.upsertContacts.mockResolvedValue({});

            await service.syncEndUserMarketingListsByType(2);

            expect(sendgrid.upsertContacts).toHaveBeenCalledWith(
                expect.objectContaining({
                    list_ids: ['list-main', 'list-paying'],
                }),
            );
            expect(sendgrid.removeContactsFromList).toHaveBeenCalledWith('list-paywall', ['cid-2']);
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
            sendgrid.findListIdByName.mockImplementation((name) => {
                if (name.includes('Pelvic Floor Pro Users')) return Promise.resolve('list-main');
                if (name.includes('Paywall')) return Promise.resolve('list-paywall');
                if (name.includes('PFP Paying')) return Promise.resolve('list-paying');
                return Promise.resolve(null);
            });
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
