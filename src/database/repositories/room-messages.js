import BaseRepository from './base.js';

export default class RoomMessagesRepository extends BaseRepository {
    collectionName = 'messages';

    constructor(firestore, collectionMetadata) {
        super(firestore, 'rooms/{roomId}/messages', collectionMetadata);
    }
}
