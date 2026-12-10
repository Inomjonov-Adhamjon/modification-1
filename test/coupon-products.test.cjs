require('ts-node/register');

const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const express = require('express');
const { Types } = require('mongoose');
const router = require('../src/router').default;
const CouponModel = require('../src/schema/Coupon.model').default;
const ProductModel = require('../src/schema/Product.model').default;
const { CouponStatus } = require('../src/libs/enums/coupon.enum');

const originals = [];
const servers = [];

function stub(target, key, value) {
    originals.push([target, key, Object.getOwnPropertyDescriptor(target, key)]);
    Object.defineProperty(target, key, { configurable: true, writable: true, value });
}

function couponQuery(result) {
    return {
        lean() { return this; },
        exec: async () => result,
    };
}

async function apiGet(path) {
    const app = express();
    app.use(router);
    const server = await new Promise(resolve => {
        const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    });
    servers.push(server);
    const address = server.address();
    return fetch(`http://127.0.0.1:${address.port}${path}`);
}

afterEach(async () => {
    await Promise.all(servers.splice(0).map(server => new Promise(resolve => server.close(resolve))));
    for (const [target, key, descriptor] of originals.splice(0).reverse()) {
        if (descriptor) Object.defineProperty(target, key, descriptor);
        else delete target[key];
    }
});

test('coupon products API scopes to the coupon store and applies search, sort, and pagination', async () => {
    const couponId = new Types.ObjectId();
    const storeId = new Types.ObjectId();
    let match;
    let sort;
    let skip;
    let limit;
    const products = [{ _id: new Types.ObjectId(), productName: 'Green Apple' }];
    stub(CouponModel, 'findById', () => couponQuery({
        _id: couponId,
        storeId,
        couponStatus: CouponStatus.ACTIVE,
        startDate: new Date(Date.now() - 1000),
        expiryDate: new Date(Date.now() + 60000),
        usageCount: 2,
        usageLimit: 10,
    }));
    stub(ProductModel, 'find', query => {
        match = query;
        return {
            sort(value) { sort = value; return this; },
            skip(value) { skip = value; return this; },
            limit(value) { limit = value; return this; },
            populate() { return this; },
            lean() { return this; },
            exec: async () => products,
        };
    });

    const response = await apiGet(`/coupon/${couponId}/products?page=2&limit=5&order=productPrice&search=apple`);

    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), JSON.parse(JSON.stringify(products)));
    assert.equal(match.couponId.toString(), couponId.toString());
    assert.equal(match.storeId.toString(), storeId.toString());
    assert.equal(match.productStatus, 'ACTIVE');
    assert.deepEqual(match.productName, { $regex: /apple/i });
    assert.deepEqual(sort, { productPrice: 1 });
    assert.equal(skip, 5);
    assert.equal(limit, 5);
});

test('coupon products API rejects invalid coupon IDs with 404', async () => {
    const response = await apiGet('/coupon/not-an-object-id/products?page=1&limit=10&order=productName');
    assert.equal(response.status, 404);
});

test('coupon products API returns 404 for an unknown coupon', async () => {
    stub(CouponModel, 'findById', () => couponQuery(null));
    const response = await apiGet(`/coupon/${new Types.ObjectId()}/products?page=1&limit=10&order=productName`);
    assert.equal(response.status, 404);
});

test('coupon products API rejects ineligible coupons', async () => {
    const cases = [
        { couponStatus: CouponStatus.INACTIVE, startDate: new Date(Date.now() - 1000), expiryDate: new Date(Date.now() + 60000), usageCount: 1, usageLimit: 10 },
        { couponStatus: CouponStatus.ACTIVE, startDate: new Date(Date.now() - 60000), expiryDate: new Date(Date.now() - 1000), usageCount: 1, usageLimit: 10 },
        { couponStatus: CouponStatus.ACTIVE, startDate: new Date(Date.now() + 60000), expiryDate: new Date(Date.now() + 120000), usageCount: 1, usageLimit: 10 },
        { couponStatus: CouponStatus.ACTIVE, startDate: new Date(Date.now() - 1000), expiryDate: new Date(Date.now() + 60000), usageCount: 10, usageLimit: 10 },
    ];
    for (const coupon of cases) {
        stub(CouponModel, 'findById', () => couponQuery({ ...coupon }));
        const response = await apiGet(`/coupon/${new Types.ObjectId()}/products?page=1&limit=10&order=productName`);
        assert.equal(response.status, 400);
        assert.match((await response.json()).message, /not available/i);
    }
});

test('coupon products API returns an empty array when no products match', async () => {
    const couponId = new Types.ObjectId();
    stub(CouponModel, 'findById', () => couponQuery({
        _id: couponId,
        storeId: new Types.ObjectId(),
        couponStatus: CouponStatus.ACTIVE,
        startDate: new Date(Date.now() - 1000),
        expiryDate: new Date(Date.now() + 60000),
        usageCount: 1,
        usageLimit: 10,
    }));
    stub(ProductModel, 'find', () => ({
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        populate() { return this; },
        lean() { return this; },
        exec: async () => [],
    }));

    const response = await apiGet(`/coupon/${couponId}/products?page=1&limit=10&order=productName`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), []);
});
