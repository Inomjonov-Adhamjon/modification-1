import { T } from '../libs/types/common';
import { Request, Response } from 'express';
import MemberService from '../modules/Members.service';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import { AdminRequest, LoginInput, MemberInput } from '../libs/types/member';
import { Message } from '../libs/Errors';
const memberService = new MemberService();
const storeController: T = {};

// =============== Home ===============
storeController.goHome = (req: Request, res: Response) => {
    try {
        console.log("home")
        res.send('home');
    } catch (err) {
        console.log('Error, go home', err);
    }
};
// =============== Get Signup ===============
storeController.getSignup = (req: Request, res: Response) => {
    try {
        console.log("getSignup")
        res.send('signup');
    } catch (err) {
        console.log('Error, getSignup', err);
    }
};
// =============== Get login ===============
storeController.getLogin = (req: Request, res: Response) => {
    try {
        console.log("getLogin")
        res.send('login');
    } catch (err) {
        console.log('Error, get login', err);
    }
};

// =============== Process Signup ===============
storeController.processSignup = async (req: AdminRequest, res: Response) => {
    try {
        console.log('processSignup');

        const newMember: MemberInput = req.body;
        newMember.memberType = MemberType.ADMIN;

        const result = await memberService.processSignup(req.body);
        // Sessions Authentication
        req.session.member = result;
        req.session.save(function () {
            res.send(result);
        });
    } catch (err) {
        console.log('Error, processSignup', err);
        res.send(err);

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
            res.send(result);
        });
    } catch (err) {
        console.log('Error, processLogin', err);
        res.send(err)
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


export default storeController;

