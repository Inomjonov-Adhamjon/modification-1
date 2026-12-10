require('ts-node/register');

const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const mongoose = require('mongoose');
const { Types } = mongoose;
const Errors = require('../src/libs/Errors').default;
const { CouponDiscountType, CouponStatus } = require('../src/libs/enums/coupon.enum');
const CouponModel = require('../src/schema/Coupon.model').default;
const CouponUsageModel = require('../src/schema/CouponUsage.model').default;
const ProductModel = require('../src/schema/Product.model').default;
const OrderModel = require('../src/schema/Order.model').default;
const OrderItemModel = require('../src/schema/OrderItem.model').default;
const CouponService = require('../src/modules/Coupon.service').default;
const OrderService = require('../src/modules/Order.service').default;

const originals = [];

function stub(target, key, value) {
    originals.push([target, key, Object.getOwnPropertyDescriptor(target, key)]);
    Object.defineProperty(target, key, {
        configurable: true,
        writable: true,
        value,
    });
}

function query(result, onSession = () => {}) {
    return {
        session(session) {
            onSession(session);
            return this;
        },
        exec: async () => result,
    };
}

afterEach(() => {
    for (const [target, key, descriptor] of originals.splice(0).reverse()) {
        if (descriptor) Object.defineProperty(target, key, descriptor);
        else delete target[key];
    }
});

test('coupon creation takes its store ID from the authenticated identity', async () => {
    const storeId = new Types.ObjectId();
    let created;
    stub(CouponModel, 'create', async input => {
        created = input;
        return input;
    });

    await new CouponService().createCoupon(
        { _id: storeId.toHexString(), memberType: 'SHOP' },
        {
            couponName: '10 percent',
            couponDesc: 'Save ten percent on your basket',
            couponCode: ' save10 ',
            discountType: CouponDiscountType.PERCENTAGE,
            discountValue: '10',
            minimumOrderAmount: '0',
            startDate: '2026-01-01T00:00:00.000Z',
            expiryDate: '2027-01-01T00:00:00.000Z',
            usageLimit: '12',
            couponImage: Array.from({ length: 5 }, (_, index) => `/uploads/coupons/${index}.jpg`),
            storeId: new Types.ObjectId().toHexString(),
        }
    );

    assert.equal(created.storeId.toString(), storeId.toString());
    assert.equal(created.couponDesc, 'Save ten percent on your basket');
    assert.equal(created.couponCode, 'SAVE10');
    const couponDocument = new CouponModel(created);
    assert.equal(couponDocument.usageCount, 0);
    assert.equal(couponDocument.couponStatus, CouponStatus.ACTIVE);
});

test('coupon creation requires exactly five images', async () => {
    let databaseCalled = false;
    stub(CouponModel, 'create', async () => {
        databaseCalled = true;
    });

    for (const imageCount of [0, 4, 6]) {
        await assert.rejects(
            new CouponService().createCoupon(
                { _id: new Types.ObjectId().toHexString(), memberType: 'SHOP' },
                {
                    couponName: '10 percent',
                    couponCode: 'SAVE10',
                    discountType: CouponDiscountType.PERCENTAGE,
                    discountValue: 10,
                    minimumOrderAmount: 0,
                    startDate: '2026-01-01T00:00:00.000Z',
                    expiryDate: '2027-01-01T00:00:00.000Z',
                    usageLimit: 12,
                    couponImage: Array.from(
                        { length: imageCount },
                        (_, index) => `/uploads/coupons/${index}.jpg`
                    ),
                }
            ),
            error => error instanceof Errors && error.code === 400
        );
    }

    assert.equal(databaseCalled, false);
});

test('public coupon listing returns only active coupons within their dates', async () => {
    const coupons = [{
        couponCode: 'SAVE',
        couponStatus: CouponStatus.ACTIVE,
        usageCount: 3,
        couponImage: ['/Users/farmbox/uploads/coupons/save.jpg'],
    }];
    let capturedFilter;
    let capturedSort;
    let capturedSelection;

    stub(CouponModel, 'find', filter => {
        capturedFilter = filter;
        return {
            select(selection) {
                capturedSelection = selection;
                return this;
            },
            sort(order) {
                capturedSort = order;
                return this;
            },
            lean() {
                return this;
            },
            exec: async () => coupons,
        };
    });

    const result = await new CouponService().getPublicCoupons();

    assert.deepEqual(result, [{
        couponCode: 'SAVE',
        couponStatus: CouponStatus.ACTIVE,
        couponImage: ['/uploads/coupons/save.jpg'],
    }]);
    assert.deepEqual(Object.keys(capturedFilter).sort(), [
        '$expr',
        'couponStatus',
        'expiryDate',
        'startDate',
    ]);
    assert.deepEqual(capturedFilter.$expr, { $lt: ['$usageCount', '$usageLimit'] });
    assert.equal(capturedSelection, '-usageCount');
    assert.equal(capturedFilter.couponStatus, CouponStatus.ACTIVE);
    assert.ok(capturedFilter.startDate.$lte instanceof Date);
    assert.ok(capturedFilter.expiryDate.$gte instanceof Date);
    assert.equal(capturedSelection, '-usageCount');
    assert.deepEqual(capturedSort, { createdAt: -1 });
});

test('public coupon lookup returns one eligible coupon in the public shape', async () => {
    const couponId = new Types.ObjectId();
    let capturedFilter;
    let capturedSelection;
    stub(CouponModel, 'findOne', filter => {
        capturedFilter = filter;
        return {
            select(selection) {
                capturedSelection = selection;
                return this;
            },
            lean() { return this; },
            exec: async () => ({
                _id: couponId,
                couponCode: 'SAVE',
                couponStatus: CouponStatus.ACTIVE,
                usageCount: 1,
                usageLimit: 5,
                couponImage: ['/Users/farmbox/uploads/coupons/save.jpg'],
            }),
        };
    });

    const result = await new CouponService().getPublicCouponById(couponId.toHexString());

    assert.equal(result.couponCode, 'SAVE');
    assert.equal(result.usageCount, undefined);
    assert.deepEqual(result.couponImage, ['/uploads/coupons/save.jpg']);
    assert.equal(capturedFilter._id.toString(), couponId.toString());
    assert.equal(capturedFilter.couponStatus, CouponStatus.ACTIVE);
    assert.deepEqual(capturedFilter.$expr, { $lt: ['$usageCount', '$usageLimit'] });
    assert.equal(capturedSelection, '-usageCount');
});

test('public coupon lookup returns 404 for an invalid ID', async () => {
    await assert.rejects(
        new CouponService().getPublicCouponById('invalid-id'),
        error => error instanceof Errors && error.code === 404
    );
});

test('public coupon lookup returns 404 when the coupon does not exist', async () => {
    stub(CouponModel, 'findOne', () => ({
        select() { return this; },
        lean() { return this; },
        exec: async () => null,
    }));

    await assert.rejects(
        new CouponService().getPublicCouponById(new Types.ObjectId().toHexString()),
        error => error instanceof Errors && error.code === 404
    );
});

test('admins cannot create coupons', async () => {
    let databaseCalled = false;
    stub(CouponModel, 'create', async () => {
        databaseCalled = true;
    });

    await assert.rejects(
        new CouponService().createCoupon(
            { _id: new Types.ObjectId().toHexString(), memberType: 'ADMIN' },
            {}
        ),
        error => error instanceof Errors && error.code === 403
    );
    assert.equal(databaseCalled, false);
});

test('coupon updates are scoped to the owner and reject protected fields', async () => {
    const couponId = new Types.ObjectId();
    const storeId = new Types.ObjectId();
    const existing = {
        _id: couponId,
        storeId,
        couponName: 'Original',
        couponDesc: 'Original description',
        couponCode: 'SAVE',
        couponImage: [],
        discountType: CouponDiscountType.FIXED,
        discountValue: 5,
        minimumOrderAmount: 0,
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        expiryDate: new Date('2027-01-01T00:00:00.000Z'),
        usageLimit: 10,
        usageCount: 0,
        couponStatus: CouponStatus.ACTIVE,
    };
    let updateFilter;
    let updateData;
    let updateCalls = 0;

    stub(CouponModel, 'findOne', () => query(existing));
    stub(CouponModel, 'findOneAndUpdate', (filter, update) => {
        updateCalls++;
        updateFilter = filter;
        updateData = update;
        return query({ ...existing, ...update });
    });

    await new CouponService().updateCoupon(
        { _id: storeId.toHexString(), memberType: 'SHOP' },
        couponId.toHexString(),
        { couponName: 'Updated', couponDesc: 'Updated description' }
    );
    assert.equal(updateFilter.storeId.toString(), storeId.toString());
    assert.equal(updateFilter._id.toString(), couponId.toString());
    assert.equal(updateData.couponName, 'Updated');
    assert.equal(updateData.couponDesc, 'Updated description');
    assert.equal('storeId' in updateData, false);
    assert.equal('usageCount' in updateData, false);
    assert.equal('couponStatus' in updateData, false);

    const deactivated = await new CouponService().updateCoupon(
        { _id: storeId.toHexString(), memberType: 'SHOP' },
        couponId.toHexString(),
        { couponStatus: CouponStatus.INACTIVE }
    );
    assert.equal(updateData.couponStatus, CouponStatus.INACTIVE);
    assert.equal(deactivated.couponStatus, CouponStatus.INACTIVE);

    await assert.rejects(
        new CouponService().updateCoupon(
            { _id: storeId.toHexString(), memberType: 'SHOP' },
            couponId.toHexString(),
            { couponStatus: CouponStatus.ACTIVE }
        ),
        error => error instanceof Errors && error.code === 400
    );
    assert.equal(updateCalls, 2);
});

test('coupon updates append new images without dropping existing images', async () => {
    const couponId = new Types.ObjectId();
    const storeId = new Types.ObjectId();
    const existing = {
        _id: couponId,
        storeId,
        couponName: 'Original',
        couponDesc: 'Original description',
        couponCode: 'SAVE',
        couponImage: ['/uploads/coupons/existing.jpg'],
        discountType: CouponDiscountType.FIXED,
        discountValue: 5,
        minimumOrderAmount: 0,
        startDate: new Date('2026-01-01T00:00:00.000Z'),
        expiryDate: new Date('2027-01-01T00:00:00.000Z'),
        usageLimit: 10,
        usageCount: 0,
        couponStatus: CouponStatus.ACTIVE,
    };
    let updateData;

    stub(CouponModel, 'findOne', () => query(existing));
    stub(CouponModel, 'findOneAndUpdate', (_filter, update) => {
        updateData = update;
        return query({ ...existing, ...update });
    });

    await new CouponService().updateCoupon(
        { _id: storeId.toHexString(), memberType: 'SHOP' },
        couponId.toHexString(),
        { couponImage: ['/uploads/coupons/new.jpg'] }
    );

    assert.deepEqual(updateData.couponImage, [
        '/uploads/coupons/existing.jpg',
        '/uploads/coupons/new.jpg',
    ]);
});

test('coupon discounts are calculated server-side and capped at the subtotal', async () => {
    const storeId = new Types.ObjectId();
    const memberId = new Types.ObjectId();
    const session = {};
    let activeCoupon;

    stub(CouponModel, 'findOne', () => query(activeCoupon));
    stub(CouponUsageModel, 'findOne', () => query(null));

    for (const [discountType, discountValue, subtotal, delivery, expected] of [
        [CouponDiscountType.PERCENTAGE, 12.5, 80, 0, 10],
        [CouponDiscountType.FIXED, 25, 20, 5, 20],
        [CouponDiscountType.FREE_SHIPPING, 0, 20, 5, 5],
        [CouponDiscountType.PERCENTAGE, 100, 0.005, 5, 0.005],
    ]) {
        activeCoupon = {
            _id: new Types.ObjectId(),
            couponCode: 'SAVE',
            couponStatus: CouponStatus.ACTIVE,
            discountType,
            discountValue,
            minimumOrderAmount: 0,
            usageCount: 0,
            usageLimit: 10,
        };
        const result = await new CouponService().prepareCouponForOrder(
            storeId,
            memberId,
            ' save ',
            subtotal,
            delivery,
            session
        );
        assert.equal(result.discountAmount, expected);
    }
});

test('coupon usage is rejected after prior redemption or the global limit', async () => {
    const service = new CouponService();
    const storeId = new Types.ObjectId();
    const memberId = new Types.ObjectId();
    const session = {};
    const coupon = {
        _id: new Types.ObjectId(),
        couponCode: 'SAVE',
        couponStatus: CouponStatus.ACTIVE,
        discountType: CouponDiscountType.FIXED,
        discountValue: 5,
        minimumOrderAmount: 0,
        usageCount: 0,
        usageLimit: 1,
    };

    stub(CouponModel, 'findOne', () => query(coupon));
    stub(CouponUsageModel, 'findOne', () => query({ _id: new Types.ObjectId() }));
    await assert.rejects(
        service.prepareCouponForOrder(storeId, memberId, 'SAVE', 20, 0, session),
        error => error instanceof Errors && error.message === 'You have already used this coupon.'
    );

    stub(CouponUsageModel, 'findOne', () => query(null));
    coupon.usageCount = 1;
    await assert.rejects(
        service.prepareCouponForOrder(storeId, memberId, 'SAVE', 20, 0, session),
        error => error instanceof Errors && error.message === 'This coupon has reached its usage limit.'
    );
});

test('coupon usage increments atomically and records the order redemption', async () => {
    const couponId = new Types.ObjectId();
    const memberId = new Types.ObjectId();
    const storeId = new Types.ObjectId();
    const orderId = new Types.ObjectId();
    const session = {};
    let updateFilter;
    let usage;

    stub(CouponModel, 'findOneAndUpdate', (filter) => {
        updateFilter = filter;
        return query({ _id: couponId });
    });
    stub(CouponUsageModel, 'create', async (documents, options) => {
        usage = { document: documents[0], options };
        return documents;
    });

    await new CouponService().recordCouponUsage(
        {
            couponId,
            couponCode: 'SAVE',
            discountAmount: 5,
        },
        memberId,
        storeId,
        orderId,
        session
    );

    assert.deepEqual(updateFilter.$expr, { $lt: ['$usageCount', '$usageLimit'] });
    assert.equal(updateFilter.storeId, storeId);
    assert.equal(usage.document.memberId, memberId);
    assert.equal(usage.document.orderId, orderId);
    assert.equal(usage.document.discountAmount, 5);
    assert.equal(usage.options.session, session);
});

test('inactive coupons cannot be updated or reactivated', async () => {
    const couponId = new Types.ObjectId();
    const storeId = new Types.ObjectId();
    const inactiveCoupon = {
        _id: couponId,
        storeId,
        couponStatus: CouponStatus.INACTIVE,
    };
    let updateQuery;

    stub(CouponModel, 'findOne', () => query(inactiveCoupon));
    stub(CouponModel, 'findOneAndUpdate', filter => {
        updateQuery = filter;
        return query(null);
    });

    await assert.rejects(
        new CouponService().updateCoupon(
            { _id: storeId.toHexString(), memberType: 'SHOP' },
            couponId.toHexString(),
            { couponStatus: CouponStatus.ACTIVE }
        ),
        error => error instanceof Errors && error.message ===
            'Deactivated coupons cannot be updated or reactivated.'
    );
    assert.equal(updateQuery, undefined);
});

test('checkout uses database prices and the product store when applying a coupon', async () => {
    const productId = new Types.ObjectId();
    const storeId = new Types.ObjectId();
    const memberId = new Types.ObjectId();
    const orderId = new Types.ObjectId();
    let orderData;
    let itemData;
    let appliedStoreId;
    let redeemedOrderId;
    const session = {
        withTransaction: async callback => callback(),
        endSession: async () => {},
    };
    const application = {
        couponId: new Types.ObjectId(),
        couponCode: 'SAVE',
        discountAmount: 5.1,
    };

    stub(mongoose, 'startSession', async () => session);
    stub(ProductModel, 'findOne', () => query({
        _id: productId,
        storeId,
        productStatus: 'ACTIVE',
        productPrice: 25.5,
        productLeftCount: 5,
    }));
    stub(OrderModel, 'create', async (input) => {
        orderData = Array.isArray(input) ? input[0] : input;
        return Array.isArray(input) ? [{ ...orderData, _id: orderId }] : { ...orderData, _id: orderId };
    });
    stub(OrderItemModel, 'create', async input => {
        itemData = input;
        return input;
    });

    const service = new OrderService();
    service.couponService.prepareCouponForOrder = async (actualStoreId) => {
        appliedStoreId = actualStoreId;
        return application;
    };
    service.couponService.recordCouponUsage = async (_application, _memberId, _storeId, actualOrderId) => {
        redeemedOrderId = actualOrderId;
    };

    const result = await service.createOrder(
        { _id: memberId.toHexString(), memberType: 'USER' },
        {
            items: [{ productId: productId.toHexString(), itemQuantity: 2, itemPrice: 999 }],
            couponsByStore: { [storeId.toHexString()]: 'SAVE' },
            orderDiscount: 999,
        }
    );

    assert.equal(appliedStoreId.toString(), storeId.toString());
    assert.equal(orderData.orderSubtotal, 51);
    assert.equal(orderData.orderDiscount, 5.1);
    assert.equal(orderData.orderTotal, 45.9);
    assert.equal(itemData[0].itemPrice, 25.5);
    assert.equal(redeemedOrderId.toString(), orderId.toString());
    assert.equal(result.length, 1);
});
