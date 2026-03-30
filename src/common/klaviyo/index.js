import { ApiKeySession, ProfilesApi, ListsApi } from 'klaviyo-api';
import config from '../../configs/klaviyo.js';

const session = new ApiKeySession(config.apiKey);

export default {
    profilesApi: new ProfilesApi(session),
    listsApi: new ListsApi(session),
};
