import client from '@sendgrid/client';
import config from '../../configs/sendgrid.js';

const PAGE_SIZE = 100;

export function parseNextPageToken(nextUrl) {
    if (!nextUrl) {
        return null;
    }
    try {
        const token = new URL(nextUrl).searchParams.get('page_token');
        return token && token.length > 0 ? token : null;
    } catch {
        return null;
    }
}

function normalizeBody(body) {
    if (body == null || body === '') {
        return {};
    }
    return typeof body === 'string' ? JSON.parse(body) : body;
}

class SendGrid {
    constructor() {
        if (config.apiKey) {
            client.setApiKey(config.apiKey);
        }
    }

    isConfigured() {
        return Boolean(config.apiKey);
    }

    async _request(req) {
        try {
            const [response, body] = await client.request(req);
            return { statusCode: response.statusCode, body: normalizeBody(body) };
        } catch (err) {
            const statusCode = err.code ?? 500;
            const parsed = normalizeBody(err.response?.body);
            const msg = parsed?.errors?.[0]?.message ?? err.message ?? 'SendGrid request failed';
            const error = new Error(msg);
            error.statusCode = statusCode;
            error.body = parsed;
            throw error;
        }
    }

    async fetchListsPage(pageToken) {
        const qs = new URLSearchParams({ page_size: String(PAGE_SIZE) });
        if (pageToken) {
            qs.set('page_token', pageToken);
        }
        return this._request({
            url: `/v3/marketing/lists?${qs.toString()}`,
            method: 'GET',
        });
    }

    async findListIdByName(name) {
        let pageToken;
        for (;;) {
            const { statusCode, body } = await this.fetchListsPage(pageToken);
            if (statusCode !== 200) {
                const msg = body?.errors?.[0]?.message || 'Failed to fetch SendGrid lists';
                const err = new Error(msg);
                err.statusCode = statusCode;
                err.body = body;
                throw err;
            }
            const match = (body.result || []).find((l) => l.name === name);
            if (match) {
                return match.id;
            }
            pageToken = parseNextPageToken(body._metadata?.next);
            if (!pageToken) {
                return null;
            }
        }
    }

    async createList(name) {
        const { statusCode, body } = await this._request({
            url: '/v3/marketing/lists',
            method: 'POST',
            body: { name },
        });
        if (statusCode !== 201) {
            const msg = body?.errors?.[0]?.message || 'Failed to create SendGrid list';
            const err = new Error(msg);
            err.statusCode = statusCode;
            err.body = body;
            throw err;
        }
        return { id: body.id, name: body.name };
    }

    async upsertContacts(payload) {
        const { statusCode, body } = await this._request({
            url: '/v3/marketing/contacts',
            method: 'PUT',
            body: payload,
        });
        if (statusCode !== 202) {
            const msg = body?.errors?.[0]?.message || 'Failed to upsert SendGrid contacts';
            const err = new Error(msg);
            err.statusCode = statusCode;
            err.body = body;
            throw err;
        }
        return body;
    }

    async getImportJobStatus(jobId) {
        const { statusCode, body } = await this._request({
            url: `/v3/marketing/contacts/imports/${encodeURIComponent(jobId)}`,
            method: 'GET',
        });
        if (statusCode !== 200) {
            const msg = body?.errors?.[0]?.message || 'Failed to get SendGrid import job status';
            const err = new Error(msg);
            err.statusCode = statusCode;
            err.body = body;
            throw err;
        }
        return body;
    }

    async getContactsByEmail(emails) {
        if (!emails?.length) {
            return {};
        }
        const { statusCode, body } = await this._request({
            url: '/v3/marketing/contacts/search/identifiers/email',
            method: 'POST',
            body: { identifiers: emails },
        });
        if (statusCode === 404) {
            return Object.fromEntries(emails.map((e) => [e, null]));
        }
        if (statusCode !== 200) {
            const msg = body?.errors?.[0]?.message || 'Failed to search SendGrid contacts by email';
            const err = new Error(msg);
            err.statusCode = statusCode;
            err.body = body;
            throw err;
        }
        const out = {};
        for (const e of emails) {
            out[e] = body.result?.[e]?.contact?.id ?? null;
        }
        return out;
    }

    async removeContactsFromList(listId, contactIds) {
        const ids = (contactIds || []).filter(Boolean);
        if (!ids.length) {
            return null;
        }
        const qs = new URLSearchParams();
        qs.set('contact_ids', ids.join(','));
        const { statusCode, body } = await this._request({
            url: `/v3/marketing/lists/${encodeURIComponent(listId)}/contacts?${qs.toString()}`,
            method: 'DELETE',
        });
        if (statusCode !== 202 && statusCode !== 204) {
            const msg = body?.errors?.[0]?.message || 'Failed to remove SendGrid contacts from list';
            const err = new Error(msg);
            err.statusCode = statusCode;
            err.body = body;
            throw err;
        }
        return body;
    }
}

export default new SendGrid();
