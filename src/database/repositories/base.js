export default class BaseRepository {
    collectionName = null;

    collectionMetadata = null;

    generalOptions = {
        id: null,
        isRaw: false,
        listen: false,
    };

    constructor(firestore, collectionPath, collectionMetadata) {
        this.firestore = firestore;

        this.collectionMetadata = collectionMetadata;

        this.collectionPath = this._replacer(collectionPath, collectionMetadata ?? {});

        this.collection = this.firestore.collection(this.collectionPath);
    }

    _replacer(string, replaceMap) {
        if (typeof replaceMap !== 'object') return string;

        Object.keys(replaceMap).forEach((key) => {
            string = string.replace(new RegExp(`{${key}}`, 'g'), replaceMap[key]);
        });

        return string;
    }

    _buildCondition(collection, conditionMap) {
        Object.keys(conditionMap).forEach((field) => {
            const value = conditionMap[field];

            collection = collection.where(field, ...(typeof value === 'object' ? [Object.keys(value)[0], Object.values(value)[0]] : ['==', value]));
        });
        return collection;
    }

    _buildOrder(collection, orderMap) {
        Object.keys(orderMap).forEach((field) => {
            const value = orderMap[field];

            collection = collection.orderBy(field, value);
        });
        return collection;
    }

    _buildQuery(collection, options) {
        if (options.where) {
            collection = this._buildCondition(collection, options.where);
        }

        if (options.order) {
            collection = this._buildOrder(collection, options.order);
        }

        if (options.limit) {
            collection = collection.limit(options.limit);
        }

        if (options.offset) {
            collection = collection.offset(options.offset);
        }

        if (options.startAfter) {
            collection = collection.startAfter(options.startAfter);
        }

        return collection;
    }

    async create(data, options) {
        options = { ...this.generalOptions, ...options };

        const docRef = options.id ? await this.collection.doc(String(options.id)).set(data) : await this.collection.add(data);

        if (options.isRaw) return docRef;

        return { id: docRef.id, ...data };
    }

    async findById(id, options) {
        options = { ...this.generalOptions, ...options };

        const doc = await this.collection.doc(id).get();

        return doc.exists ? (options.isRaw ? doc : { id: doc.id, ...doc.data() }) : null;
    }

    async findAll(options) {
        options = { ...this.generalOptions, ...options };

        let { collection } = this;

        options.startAfter = options.startAfter ? await this.findById(options.startAfter, { isRaw: true }) : null;

        collection = this._buildQuery(collection, options);

        const snapshot = await collection.get();

        if (options.isRaw) return snapshot;

        return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    }

    async update(id, data) {
        return this.collection.doc(id).update(data);
    }

    async delete(id) {
        await this.collection.doc(id).delete();
    }

    async deleteAll({ chunks = 450 } = {}) {
        let docs = await this.findAll({ limit: chunks, isRaw: true });

        const batches = [];
        while (docs.docs.length) {
            console.log(docs.docs.length);
            const batch = this.firestore.batch();

            docs.docs.forEach((doc) => batch.delete(doc.ref));

            batches.push(batch);

            // eslint-disable-next-line no-await-in-loop
            docs = await this.findAll({ limit: chunks, isRaw: true, startAfter: docs.docs[docs.docs.length - 1].id });
        }

        await Promise.all(batches.map((batch) => batch.commit()));
    }

    listen(callback, options) {
        options = { ...this.generalOptions, ...options };

        let { collection } = this;

        collection = this._buildQuery(collection, options);

        return collection.onSnapshot(callback);
    }
}
