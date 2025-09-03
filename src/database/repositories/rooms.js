import BaseRepository from './base.js';

export default class RoomsRepository extends BaseRepository {
    collectionName = 'rooms';

    constructor(firestore) {
        super(firestore, 'rooms');
    }
}
