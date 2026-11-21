import express from 'express';
const router = express.Router();
import memberController from './controller/member.controller';
import productController from './controller/product.controller';
import makeUploader from './libs/utils/uploader';
import orderController from './controller/order.controller';

// members / stores

router.post('/login', memberController.login);

router.post('/signup', memberController.signup);

router.post(
    '/logout',
    memberController.verifyAuth,
    memberController.logout)

router.get(
    '/detail',
    memberController.verifyAuth,
    memberController.getMemberDetail)

router.post(
    '/update',
    memberController.verifyAuth,
    makeUploader("members").fields([
        { name: "memberImage", maxCount: 1 },
        { name: "storeImage", maxCount: 1 }
    ]),
    memberController.updateMember
)

router.get(
    '/stores',
    memberController.getStores
)

router.get(
    '/top-stores',
    memberController.getTopStores
)

// products
router.get('/product/all', productController.getProducts);

router.get(
    '/product/:id',
    memberController.retrieveAuth,
    productController.getProduct
)


// Orders - memberSide
router.post(
    '/order/create',
    memberController.verifyAuth,
    orderController.createOrder)

router.get(
    '/order/all',
    memberController.verifyAuth,
    orderController.getMyOrders
);
router.post(
    '/order/update',
    memberController.verifyAuth,
    orderController.updateOrder
)


// Orders - storeSide
router.get(
    '/storeOrder/all',
    memberController.verifyAuth,
    memberController.verifyStore,
    orderController.getStoreOrders)

router.post(
    '/storeOrder/update/:id',
    memberController.verifyAuth,
    memberController.verifyStore,
    orderController.updateStoreOrderStatus)

//  Store product
router.get(
    '/storeProduct/all',
    memberController.verifyAuth,
    memberController.verifyStore,
    productController.getStoreProducts
);
router.post(
    '/storeProduct/create',
    memberController.verifyAuth,
    memberController.verifyStore,
    makeUploader('products').array('productImages', 5),
    productController.createNewProduct);
router.post(
    '/storeProduct/update/:id',
    memberController.verifyAuth,
    memberController.verifyStore,
    productController.updateStoreProduct
);

export default router;
