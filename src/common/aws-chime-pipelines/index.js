import { ChimeSDKMediaPipelinesClient } from '@aws-sdk/client-chime-sdk-media-pipelines';

export default new ChimeSDKMediaPipelinesClient({
    region: process.env.CHIME_REGION ?? 'us-west-2',
    credentials: {
        accessKeyId: process.env.CHIME_ACCESS_KEY,
        secretAccessKey: process.env.CHIME_SECRET_ACCESS_KEY,
    },
});
