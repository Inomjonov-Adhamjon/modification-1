import { T } from '../libs/types/common';
import { NextFunction, Request, Response } from 'express';
import MemberService from '../modules/Members.service';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import { AdminRequest, LoginInput, MemberInput } from '../libs/types/member';
import Errors, { HttpCode, Message } from '../libs/Errors';
const memberService = new MemberService();
const storeController: T = {};

// =============== Home ===============
storeController.goHome = (req: Request, res: Response) => {
    try {
        console.log("home")
        res.redirect('/admin');
    } catch (err) {
        console.log('Error, go home', err);
    }
};
// =============== Get Signup ===============
storeController.getSignup = (req: Request, res: Response) => {
    try {
        console.log("getSignup")
        // res.redirect('/admin');
        res.send("done")
    } catch (err) {
        console.log('Error, getSignup', err);
    }
};
// =============== Get login ===============
storeController.getLogin = (req: Request, res: Response) => {
    try {
        console.log("getLogin")
        res.redirect('/admin');
    } catch (err) {
        console.log('Error, get login', err);
    }
};

// =============== Process Signup ===============
storeController.processSignup = async (req: AdminRequest, res: Response) => {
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
        res.send(`<script> alert("${message}"); window.location.replace('admin/signup')</script>`);


    }
};

// =============== Process Login ===============
storeController.processLogin = async (req: AdminRequest, res: Response) => {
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
        res.send(`<script> alert("${message}"); window.location.replace('admin/login')</script>`);

    }
};


// ==================== Logout ====================
storeController.logout = async (req: AdminRequest, res: Response) => {
    try {
        console.log('logout');
        req.session.destroy(function () {
            res.send("done")
            // res.redirect('/admin');
        })

    } catch (err) {
        console.log('Error, processLogin', err);
        res.redirect('/admin');
    }
};


storeController.checkAuthSession = async (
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

storeController.verifyStore = (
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


export default storeController;

