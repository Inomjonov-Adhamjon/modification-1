import express from 'express';
const router = express.Router();
import memberController from './controller/member.controller';
import productController from './controller/product.controller';
import makeUploader from './libs/utils/uploader';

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

// products
router.get('/product/all', productController.getProducts);

router.get(
    '/product/:id',
    memberController.retrieveAuth,
    productController.getProduct
)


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
// router.post(
//     '/product/:id',
//     memberController.verifyAuth,
//     memberController.verifyStore,
//     productController.updateChosenProduct);

export default router;
