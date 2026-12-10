require('ts-node/register');

const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const Errors = require('../src/libs/Errors').default;
const { StoreStatus } = require('../src/libs/enums/store.enum');
const StoreModel = require('../src/schema/Store.model').default;
const MemberService = require('../src/modules/Members.service').default;
const memberController = require('../src/controller/member.controller').default;

const originalFindOne = Object.getOwnPropertyDescriptor(StoreModel, 'findOne');
const originalFind = Object.getOwnPropertyDescriptor(StoreModel, 'find');

afterEach(() => {
    if (originalFindOne) {
        Object.defineProperty(StoreModel, 'findOne', originalFindOne);
    } else {
        delete StoreModel.findOne;
    }
    if (originalFind) {
        Object.defineProperty(StoreModel, 'find', originalFind);
    } else {
        delete StoreModel.find;
    }
});

test('lists only active stores in the public store list', async () => {
    let capturedQuery;
    const stores = [{ storeName: 'Farm Shop', storeStatus: StoreStatus.ACTIVE }];

    StoreModel.find = (query) => {
        capturedQuery = query;
        return { exec: async () => stores };
    };

    const result = await new MemberService().getActiveStores();

    assert.deepEqual(capturedQuery, {
        memberType: 'SHOP',
        storeStatus: StoreStatus.ACTIVE,
    });
    assert.equal(result, stores);
});

test('the unfiltered store query includes inactive stores for admin use', async () => {
    let capturedQuery;
    const stores = [
        { storeName: 'Active Shop', storeStatus: StoreStatus.ACTIVE },
        { storeName: 'Pending Shop', storeStatus: StoreStatus.INACTIVE },
    ];

    StoreModel.find = (query) => {
        capturedQuery = query;
        return { exec: async () => stores };
    };

    const result = await new MemberService().getStores();

    assert.deepEqual(capturedQuery, { memberType: 'SHOP' });
    assert.equal(result, stores);
});

test('returns public details for a store without selecting its password', async () => {
    const id = '65f000000000000000000002';
    const store = { _id: id, storeName: 'Farm Shop', storePoints: 3 };
    let capturedQuery;
    let capturedFields;

    StoreModel.findOne = (query) => {
        capturedQuery = query;
        return {
            select(fields) {
                capturedFields = fields;
                return { exec: async () => store };
            },
        };
    };

    const result = await new MemberService().getStoreById(id);

    assert.deepEqual(capturedQuery, { _id: id, memberType: 'SHOP' });
    assert.match(capturedFields, /storeName/);
    assert.doesNotMatch(capturedFields, /storePassword/);
    assert.equal(result, store);
});

test('rejects invalid store IDs without querying the database', async () => {
    let queried = false;
    StoreModel.findOne = () => {
        queried = true;
        return { select: () => ({ exec: async () => null }) };
    };

    await assert.rejects(
        new MemberService().getStoreById('not-an-object-id'),
        (error) => error instanceof Errors && error.code === 400
    );
    assert.equal(queried, false);
});

test('returns not found when the store does not exist', async () => {
    StoreModel.findOne = () => ({
        select: () => ({ exec: async () => null }),
    });

    await assert.rejects(
        new MemberService().getStoreById('65f000000000000000000002'),
        (error) => error instanceof Errors && error.code === 404
    );
});

test('blocks inactive stores with a waiting-for-approval message', async () => {
    StoreModel.findOne = () => ({
        select() {
            return {
                lean: () => ({ exec: async () => null }),
            };
        },
    });

    const response = {
        statusCode: undefined,
        body: undefined,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
    let nextCalled = false;

    await memberController.verifyStore(
        { member: { _id: '65f000000000000000000002', memberType: 'SHOP' } },
        response,
        () => { nextCalled = true; }
    );

    assert.equal(response.statusCode, 403);
    assert.equal(response.body.message, 'Your store is waiting for approval.');
    assert.equal(nextCalled, false);
});
