import express from 'express';
const router = express.Router();
import memberController from './controller/member.controller';

router.post('/login', memberController.login);

router.post('/signup', memberController.signup);


// Store

// router.post('/storeSignup', memberController.storeSignup);
// router.post('/storeLogin', memberController.storeLogin)

// router.get(
//     '/product/all',
//     storeController.verifyStore,
//     productController.getAllProducts
// );
// router.post(
//     '/product/create',
//     storeController.verifyStore,
//     makeUploader('products').array('productImages', 5),
//     productController.createNewProduct);
// router.post(
//     '/product/:id',
//     storeController.verifyStore,
//     productController.updateChosenProduct);

export default router;