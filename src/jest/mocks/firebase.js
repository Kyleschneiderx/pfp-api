/* eslint-disable node/no-unpublished-import */
import { jest } from '@jest/globals';

export const mockFirebaseAuth = {
    verifyIdToken: jest.fn(),
    createCustomToken: jest.fn().mockResolvedValue('mock-custom-token'),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deleteUser: jest.fn(),
    getUserByEmail: jest.fn(),
};

export const mockFirebaseMessaging = {
    send: jest.fn(),
    sendMulticast: jest.fn(),
    sendAll: jest.fn(),
};

const createMockDocRef = (id, data = {}) => {
    const ref = {};
    ref.get = jest.fn().mockResolvedValue({
        exists: true,
        id,
        data: () => data,
        ref,
    });
    ref.set = jest.fn().mockResolvedValue({ id, ...ref });
    ref.update = jest.fn().mockResolvedValue(undefined);
    ref.delete = jest.fn().mockResolvedValue(undefined);
    ref.ref = ref;
    return ref;
};

const createMockDocRefMissing = () => {
    const ref = {};
    ref.get = jest.fn().mockResolvedValue({ exists: false });
    ref.set = jest.fn().mockResolvedValue(ref);
    ref.update = jest.fn().mockResolvedValue(undefined);
    ref.delete = jest.fn().mockResolvedValue(undefined);
    ref.ref = ref;
    return ref;
};

const createMockSnapshotDoc = (id = 'mock-room-1') => {
    const ref = createMockDocRef(id);
    return {
        id,
        data: () => ({
            participants: [],
            updatedAt: Date.now(),
            isGroup: false,
            lastMessage: {},
            encryptMeta: {},
        }),
        ref,
    };
};

const createCollectionChain = () => {
    const emptySnapshot = { docs: [] };
    const nonEmptySnapshot = { docs: [createMockSnapshotDoc()] };
    const getFn = jest.fn().mockResolvedValueOnce(nonEmptySnapshot).mockResolvedValue(emptySnapshot);

    const chain = {
        where: jest.fn(function () {
            return this;
        }),
        orderBy: jest.fn(function () {
            return this;
        }),
        limit: jest.fn(function () {
            return this;
        }),
        offset: jest.fn(function () {
            return this;
        }),
        startAfter: jest.fn(function () {
            return this;
        }),
        get: getFn,
    };
    return chain;
};

const createCollection = () => {
    const chain = createCollectionChain();
    const collection = {
        ...chain,
        doc: jest.fn((id) => {
            if (id === 'missing' || id === '0') return createMockDocRefMissing();
            return createMockDocRef(id, { participants: [], updatedAt: Date.now(), isGroup: false });
        }),
        add: jest.fn().mockResolvedValue({ id: 'mock-added-id' }),
    };
    return collection;
};

const collectionGroupChain = () => {
    const chain = {
        where: jest.fn(function () {
            return this;
        }),
        count: jest.fn(function () {
            return this;
        }),
        get: jest.fn(() => Promise.resolve({ data: () => ({ count: 0 }) })),
    };
    return chain;
};

const createMockBatch = () => ({
    delete: jest.fn(),
    commit: jest.fn().mockResolvedValue(undefined),
});

export const mockFirestore = {
    collection: jest.fn(() => createCollection()),
    collectionGroup: jest.fn(() => collectionGroupChain()),
    doc: jest.fn((path) => createMockDocRef(path)),
    batch: jest.fn(() => createMockBatch()),
};

export const mockFirebase = {
    auth: jest.fn(() => mockFirebaseAuth),
    messaging: jest.fn(() => mockFirebaseMessaging),
    firestore: jest.fn(() => mockFirestore),
};

export default mockFirebase;
