import { jest } from '@jest/globals';
import MailingListService from '../../../services/mailing-list-service.js';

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
            },
        };
        sendgrid = {
            isConfigured: jest.fn(() => true),
            findListIdByName: jest.fn(),
            createList: jest.fn(),
            upsertContacts: jest.fn(),
            getImportJobStatus: jest.fn(),
            getContactsByEmail: jest.fn(),
        };
        service = new MailingListService({ logger, database, sendgrid });
    });

    describe('addProfileToList', () => {
        it('returns early when user already has sendgrid_job_id', async () => {
            database.models.Users.findOne.mockResolvedValue({
                id: 1,
                email: 'a@b.com',
                sendgrid_id: null,
                sendgrid_job_id: 'pending-job',
                user_profile: {},
                metadata: {},
            });

            await service.addProfileToList(1);

            expect(sendgrid.upsertContacts).not.toHaveBeenCalled();
        });

        it('persists sendgrid_job_id after upsert', async () => {
            const mockUser = {
                id: 1,
                email: 'a@b.com',
                sendgrid_id: null,
                sendgrid_job_id: null,
                user_profile: {},
                metadata: {},
                save: jest.fn().mockResolvedValue(),
            };
            database.models.Users.findOne.mockResolvedValue(mockUser);
            sendgrid.findListIdByName.mockResolvedValue('list-uuid');
            sendgrid.upsertContacts.mockResolvedValue({ job_id: 'job-xyz' });

            await service.addProfileToList(1);

            expect(mockUser.sendgrid_job_id).toBe('job-xyz');
            expect(mockUser.save).toHaveBeenCalled();
            expect(sendgrid.upsertContacts).toHaveBeenCalled();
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
