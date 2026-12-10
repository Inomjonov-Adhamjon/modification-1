import express from 'express';
const router = express.Router();
import memberController from './controller/member.controller';
import productController from './controller/product.controller';
import makeUploader from './libs/utils/uploader';
import orderController from './controller/order.controller';
import couponController from './controller/coupon.controller';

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
// stores
router.get(
    '/stores',
    memberController.getStores
)
router.get(
    '/stores/:id',
    memberController.getStoreById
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

// Public coupons
router.get('/coupon/all', couponController.getPublicCoupons)

router.get('/coupon/:couponId/products', productController.getProductsForCoupon)

router.get('/coupon/:couponId', couponController.getPublicCouponById)

// Store coupons
router.post(
    '/storeCoupon/create',
    memberController.verifyAuth,
    memberController.verifyStore,
    makeUploader('coupons').array('couponImage', 5),
    couponController.createCoupon)
router.get(
    '/storeCoupon/all',
    memberController.verifyAuth,
    memberController.verifyStore,
    couponController.getStoreCoupons)
router.post(
    '/storeCoupon/edit/:id',
    memberController.verifyAuth,
    memberController.verifyStore,
    makeUploader('coupons').array('couponImage', 5),
    couponController.updateCoupon)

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
