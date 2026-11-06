import express from 'express';
const routerAdmin = express.Router();
import productController from './controller/product.controller';
import makeUploader from './libs/utils/uploader';
import adminController from './controller/admin.controller';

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
export default routerAdmin;