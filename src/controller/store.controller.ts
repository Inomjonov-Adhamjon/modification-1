import { T } from '../libs/types/common';
import { Request, Response } from 'express';
import MemberService from '../modules/Members.service';
import { MemberStatus, MemberType } from '../libs/enums/member.enum';
import { LoginInput, MemberInput } from '../libs/types/member';

const store: T = {};
store.goHome = (req: Request, res: Response) => {
    try {
        console.log("home")
        res.send('home page');
    } catch (err) {
        console.log('Error, go home', err);
    }
};

store.getLogin = (req: Request, res: Response) => {
    try {
        console.log("getLogin")
        res.send('login page');
    } catch (err) {
        console.log('Error, get login', err);
    }
};

store.getSignup = (req: Request, res: Response) => {
    try {
        console.log("getSignup")
        res.send('Signup page');
    } catch (err) {
        console.log('Error, getSignup', err);
    }
};



store.processLogin = async (req: Request, res: Response) => {
    try {
        console.log('processLogin')
        console.log("body:", req.body)
        const input: LoginInput = req.body;

        const memberService = new MemberService();
        const result = await memberService.processLogin(input);

        res.send(result);
    } catch (err) {
        console.log('Error, processLogin', err);
        res.send(err)
    }
};

store.processSignup = async (req: Request, res: Response) => {
    try {
        console.log('processSignup');

        const newMember: MemberInput = req.body;
        newMember.memberType = MemberType.ADMIN;

        const memberService = new MemberService();
        const result = await memberService.processSignup(req.body);
        res.send(result);
    } catch (err) {
        console.log('Error, processSignup', err);
        res.send(err);

    }
};

export default store;

