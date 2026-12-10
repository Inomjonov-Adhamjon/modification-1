import { T } from '../libs/types/common';
import { NextFunction, Request, Response } from 'express';
import MemberService from '../modules/Members.service';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import { AdminRequest, LoginInput, MemberInput } from '../libs/types/member';
import Errors, { HttpCode, Message } from '../libs/Errors';
import ProductService from '../modules/Product.service';
import CouponService from '../modules/Coupon.service';
const memberService = new MemberService();
const productService = new ProductService();
const couponService = new CouponService();
const adminController: T = {};

// =============== Home ===============
adminController.goHome = (req: Request, res: Response) => {
    try {
        console.log("home")
        Promise.all([
            productService.getAllProducts(),
            memberService.getUsers(),
            memberService.getStores(),
            couponService.countAllCoupons(),
        ]).then(([products, users, stores, coupons]) => {
            res.render('home', {
                productCount: products.length,
                userCount: users.length,
                storeCount: stores.length,
                couponCount: coupons,
            });
        }).catch((err) => {
            console.log('Error loading home dashboard counts', err);
            res.render('home', { productCount: 0, userCount: 0, storeCount: 0, couponCount: 0 });
        });
    } catch (err) {
        console.log('Error, go home', err);
    }
};
// =============== Get Signup ===============
adminController.getSignup = (req: Request, res: Response) => {
    try {
        console.log("getSignup")
        res.render("signup");
        // res.send("done")
    } catch (err) {
        console.log('Error, getSignup', err);
    }
};
// =============== Get login ===============
adminController.getLogin = (req: Request, res: Response) => {
    try {
        console.log("getLogin")
        res.render("login")
    } catch (err) {
        console.log('Error, get login', err);
    }
};

// =============== Process Signup ===============
adminController.processSignup = async (req: AdminRequest, res: Response) => {
    try {
        console.log('processSignup');
        const file = req.file;
        if (!file)
            throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRON)

        const newMember: MemberInput = req.body;
        newMember.memberImage = file?.path;
        newMember.memberType = MemberType.ADMIN;

        const result = await memberService.processSignup(newMember);
        // Sessions Authentication
        req.session.member = result;
        req.session.save(function () {
            res.redirect('product/all')
        });
    } catch (err) {
        console.log('Error, processSignup', err);
        const message =
            err instanceof Error ? err.message : Message.SOMETHING_WENT_WRON;
        res.send(`<script> alert("${message}"); window.location.replace('/admin/signup')</script>`);


    }
};

// =============== Process Login ===============
adminController.processLogin = async (req: AdminRequest, res: Response) => {
    try {
        console.log('processLogin')
        console.log("body:", req.body)
        const input: LoginInput = req.body;

        const result = await memberService.processLogin(input);

        // Sessions Authentication
        req.session.member = result;
        req.session.save(function () {
            res.redirect('product/all')
        });
    } catch (err) {
        console.log('Error, processLogin', err);
        const message =
            err instanceof Error ? err.message : Message.SOMETHING_WENT_WRON;
        res.send(`<script> alert("${message}"); window.location.replace('/admin/login')</script>`);

    }
};

// ==================== Logout ====================
adminController.logout = async (req: AdminRequest, res: Response) => {
    try {
        console.log('logout');
        req.session.destroy(function () {
            // res.send("done")
            res.redirect('/admin');
        })

    } catch (err) {
        console.log('Error, processLogin', err);
        res.redirect('/admin');
    }
};


// ==================== getUsers ====================

adminController.getUsers = async (req: Request, res: Response) => {
    try {
        console.log('getUsers')
        const result = await memberService.getUsers();

        res.render('users', { users: result });
        // res.json(result)
    } catch (err) {
        console.log('Error, getUsers', err);
        res.redirect('/admin/login');
    }
};

// ==================== updateChosenUser ====================
adminController.updateChosenUser = async (req: Request, res: Response) => {
    try {
        console.log('updateChosenUser')
        const result = await memberService.updateChosenUser(req.body);

        res.status(HttpCode.OK).json({ data: result })
        // res.json(result)

    } catch (err) {
        console.log('Error, updateChosenUser', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

// ==================== getStores ====================

adminController.getStores = async (req: Request, res: Response) => {
    try {
        console.log('getStores')
        const result = await memberService.getStores();

        res.render('stores', { stores: result });
        // res.json(result)
    } catch (err) {
        console.log('Error, getStores', err);
        res.redirect('/admin/login');
    }
};

// ==================== updateChosenUser ====================
adminController.updateChosenStore = async (req: Request, res: Response) => {
    try {
        console.log('updateChosenStore')
        const result = await memberService.updateChosenStore(req.body);

        res.status(HttpCode.OK).json({ data: result })
    } catch (err) {
        console.log('Error, updateChosenStore', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};
// ==================== checkAuthSession ====================
adminController.checkAuthSession = async (
    req: AdminRequest,
    res: Response
) => {
    try {
        console.log('checkAuthSession');
        if (req.session?.member)
            res.send(`<script> alert("${req.session.member.memberName}") </script>`);
        else res.send(`<script> alert("${Message.NOT_AUTHENTICATED}") </script>`);

    } catch (err) {
        console.log('Error, processLogin', err);
        res.send(err)
    }
};
// ==================== verifyAdnin ====================
adminController.verifyAdmin = (
    req: AdminRequest,
    res: Response,
    next: NextFunction
) => {
    if (req.session?.member?.memberType === MemberType.ADMIN) {
        req.member = req.session.member;
        next();
    } else {
        const message = Message.NOT_AUTHENTICATED;
        res.send(
            `<script> alert("${message}"); window.location.replace('/admin/login'); </script>`
        );
    };
};


export default adminController;

