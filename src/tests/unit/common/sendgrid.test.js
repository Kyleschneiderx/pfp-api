import { jest } from '@jest/globals';
import client from '@sendgrid/client';
import sendgrid, { parseNextPageToken } from '../../../common/sendgrid/index.js';

describe('parseNextPageToken', () => {
    it('returns null when next url is missing', () => {
        expect(parseNextPageToken(null)).toBeNull();
        expect(parseNextPageToken(undefined)).toBeNull();
        expect(parseNextPageToken('')).toBeNull();
    });

    it('extracts page_token from SendGrid next URL', () => {
        const url = 'https://api.sendgrid.com/v3/marketing/lists?page_size=100&page_token=abc123';
        expect(parseNextPageToken(url)).toBe('abc123');
    });

    it('returns null when page_token is empty', () => {
        const url = 'https://api.sendgrid.com/v3/marketing/lists?page_size=100&page_token=';
        expect(parseNextPageToken(url)).toBeNull();
    });
});

describe('SendGrid marketing helpers', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('findListIdByName scans multiple pages', async () => {
        jest.spyOn(client, 'request')
            .mockResolvedValueOnce([
                { statusCode: 200 },
                {
                    result: [{ id: 'a', name: 'Other' }],
                    _metadata: {
                        next: 'https://api.sendgrid.com/v3/marketing/lists?page_size=100&page_token=t1',
                    },
                },
            ])
            .mockResolvedValueOnce([
                { statusCode: 200 },
                {
                    result: [{ id: 'b', name: 'Pelvic Floor Pro Users' }],
                    _metadata: {},
                },
            ]);

        const id = await sendgrid.findListIdByName('Pelvic Floor Pro Users');

        expect(id).toBe('b');
        expect(client.request).toHaveBeenCalledTimes(2);
        expect(client.request.mock.calls[0][0].url).toContain('page_size=100');
        expect(client.request.mock.calls[0][0].url).not.toContain('page_token');
        expect(client.request.mock.calls[1][0].url).toContain('page_token=t1');
    });

    it('getImportJobStatus returns body on 200', async () => {
        jest.spyOn(client, 'request').mockResolvedValueOnce([{ statusCode: 200 }, { id: 'job-1', status: 'completed', job_type: 'upsert' }]);

        const body = await sendgrid.getImportJobStatus('job-1');

        expect(body.status).toBe('completed');
        expect(client.request).toHaveBeenCalledWith({
            url: '/v3/marketing/contacts/imports/job-1',
            method: 'GET',
        });
    });

    it('getImportJobStatus throws on non-200', async () => {
        jest.spyOn(client, 'request').mockResolvedValueOnce([{ statusCode: 500 }, { errors: [{ message: 'upstream' }] }]);

        await expect(sendgrid.getImportJobStatus('job-1')).rejects.toThrow('upstream');
    });

    it('getContactsByEmail maps contact ids on 200', async () => {
        jest.spyOn(client, 'request').mockResolvedValueOnce([
            { statusCode: 200 },
            {
                result: {
                    'a@b.com': { contact: { id: 'contact-uuid' } },
                },
            },
        ]);

        const out = await sendgrid.getContactsByEmail(['a@b.com']);

        expect(out['a@b.com']).toBe('contact-uuid');
        expect(client.request).toHaveBeenCalledWith({
            url: '/v3/marketing/contacts/search/identifiers/email',
            method: 'POST',
            body: { identifiers: ['a@b.com'] },
        });
    });

    it('getContactsByEmail returns nulls on 404', async () => {
        jest.spyOn(client, 'request').mockResolvedValueOnce([{ statusCode: 404 }, {}]);

        const out = await sendgrid.getContactsByEmail(['a@b.com']);

        expect(out['a@b.com']).toBeNull();
    });

    it('getContactsByEmail returns empty object for empty input', async () => {
        jest.spyOn(client, 'request');

        const out = await sendgrid.getContactsByEmail([]);

        expect(out).toEqual({});
        expect(client.request).not.toHaveBeenCalled();
    });

    it('removeContactsFromList sends DELETE with contact_ids query', async () => {
        jest.spyOn(client, 'request').mockResolvedValueOnce([{ statusCode: 202 }, {}]);

        await sendgrid.removeContactsFromList('list-uuid', ['c1', 'c2']);

        expect(client.request).toHaveBeenCalledWith({
            url: '/v3/marketing/lists/list-uuid/contacts?contact_ids=c1%2Cc2',
            method: 'DELETE',
        });
    });

    it('removeContactsFromList returns null for empty contact ids', async () => {
        jest.spyOn(client, 'request');

        const out = await sendgrid.removeContactsFromList('list-uuid', []);

        expect(out).toBeNull();
        expect(client.request).not.toHaveBeenCalled();
    });
});
