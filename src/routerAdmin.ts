import express from 'express';
const routerAdmin = express.Router();
import store from './controller/store.controller';

routerAdmin.get('/', store.goHome);

routerAdmin
    .get('/login', store.getLogin)
    .post('/login', store.processLogin);

routerAdmin
    .get('/signup', store.getSignup)
    .post('/signup', store.processSignup);
export default routerAdmin;