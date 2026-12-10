require('ts-node/register');

const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const Errors = require('../src/libs/Errors').default;
const ProductService = require('../src/modules/Product.service').default;
const ProductModel = require('../src/schema/Product.model').default;
const ViewService = require('../src/modules/View.service').default;

const originalFindOne = Object.getOwnPropertyDescriptor(ProductModel, 'findOne');
const originalFindByIdAndUpdate = Object.getOwnPropertyDescriptor(ProductModel, 'findByIdAndUpdate');
const originalInsertMemberView = ViewService.prototype.insertMemberView;

afterEach(() => {
    if (originalFindOne) Object.defineProperty(ProductModel, 'findOne', originalFindOne);
    else delete ProductModel.findOne;

    if (originalFindByIdAndUpdate) {
        Object.defineProperty(ProductModel, 'findByIdAndUpdate', originalFindByIdAndUpdate);
    } else {
        delete ProductModel.findByIdAndUpdate;
    }

    ViewService.prototype.insertMemberView = originalInsertMemberView;
});

test('rejects an invalid product ID before querying MongoDB', async () => {
    let queried = false;
    ProductModel.findOne = () => {
        queried = true;
        return { exec: async () => null };
    };

    await assert.rejects(
        new ProductService().getProduct(null, 'not-an-object-id'),
        (error) => error instanceof Errors && error.code === 400
    );
    assert.equal(queried, false);
});

test('increments an authenticated product view only on the first unique insert', async () => {
    const productId = '65f000000000000000000003';
    const product = { _id: productId, productViews: 0 };
    const updatedProduct = { _id: productId, productViews: 1 };

    ProductModel.findOne = () => ({ exec: async () => product });
    ProductModel.findByIdAndUpdate = () => ({ exec: async () => updatedProduct });
    ViewService.prototype.insertMemberView = async () => true;

    const result = await new ProductService().getProduct(
        { _id: '65f000000000000000000001', memberType: 'USER' },
        productId
    );

    assert.equal(result, updatedProduct);
});

test('does not increment or create a view for duplicate or anonymous views', async () => {
    const productId = '65f000000000000000000003';
    const product = { _id: productId, productViews: 1 };
    let insertCalls = 0;

    ProductModel.findOne = () => ({ exec: async () => product });
    ViewService.prototype.insertMemberView = async () => {
        insertCalls++;
        return false;
    };

    const duplicateResult = await new ProductService().getProduct(
        { _id: '65f000000000000000000001', memberType: 'USER' },
        productId
    );
    const anonymousResult = await new ProductService().getProduct(null, productId);

    assert.equal(duplicateResult, product);
    assert.equal(anonymousResult, product);
    assert.equal(insertCalls, 1);
});
