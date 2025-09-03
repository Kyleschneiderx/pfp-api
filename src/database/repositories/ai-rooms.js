import BaseRepository from './base.js';

export default class AiRoomsRepository extends BaseRepository {
    collectionName = 'rooms-ai';

    constructor(firestore) {
        super(firestore, 'rooms-ai');
    }
}
