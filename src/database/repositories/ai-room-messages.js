import BaseRepository from './base.js';

export default class AiRoomMessagesRepository extends BaseRepository {
    collectionName = 'messages';

    constructor(firestore, collectionMetadata) {
        super(firestore, 'rooms-ai/{roomId}/messages', collectionMetadata);
    }
}
