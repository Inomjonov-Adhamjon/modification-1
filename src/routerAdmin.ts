import express from 'express';
const routerAdmin = express.Router();
import productController from './controller/product.controller';
import makeUploader from './libs/utils/uploader';
import adminController from './controller/admin.controller';
import couponController from './controller/coupon.controller';

routerAdmin.get('/', adminController.goHome);

routerAdmin
    .get('/signup', adminController.getSignup)
    .post(
        '/signup',
        makeUploader('members').single('memberImage'),
        adminController.processSignup);

routerAdmin
    .get('/login', adminController.getLogin)
    .post('/login', adminController.processLogin);


routerAdmin.get('/logout', adminController.logout);
routerAdmin.get('/check-me', adminController.checkAuthSession)


//  Product //
routerAdmin.get(
    '/product/all',
    adminController.verifyAdmin,
    productController.getAllProducts
);

//  update choosen product
routerAdmin.post(
    '/product/:id',
    adminController.verifyAdmin,
    productController.updateChosenProduct
);

routerAdmin.get(
    '/coupon/all',
    adminController.verifyAdmin,
    couponController.getAllCoupons
);

routerAdmin.post(
    '/coupon/:id',
    adminController.verifyAdmin,
    couponController.updateAdminCoupon
);

// get all users
routerAdmin.get(
    '/user/all',
    adminController.verifyAdmin,
    adminController.getUsers);
// update choosen user
routerAdmin.post(
    '/user/edit',
    adminController.verifyAdmin,
    adminController.updateChosenUser);

// get all stores 
routerAdmin.get(
    '/store/all',
    adminController.verifyAdmin,
    adminController.getStores);
// update choosen user
routerAdmin.post(
    '/store/edit',
    adminController.verifyAdmin,
    adminController.updateChosenStore);
export default routerAdmin;
