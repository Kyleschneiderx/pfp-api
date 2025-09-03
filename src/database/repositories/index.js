import RoomsRepository from './rooms.js';
import RoomMessagesRepository from './room-messages.js';
import AiRoomsRepository from './ai-rooms.js';
import AiRoomMessagesRepository from './ai-room-messages.js';

const repositories = {
    RoomsRepository,
    RoomMessagesRepository,
    AiRoomsRepository,
    AiRoomMessagesRepository,
};

export default (firestore) =>
    Object.fromEntries(Object.entries(repositories).map(([key, Repo]) => [key, (collectionMetadata) => new Repo(firestore, collectionMetadata)]));
