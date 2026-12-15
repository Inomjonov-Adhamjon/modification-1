import { T } from '../libs/types/common';
import { NextFunction, Request, Response } from 'express';
import MemberService from '../modules/Members.service';
import {
    Member,
    Store,
    AdminRequest,
    SignupInput,
    ApiLoginInput,
    ExtendedRequest,
    AuthenticatedRequest,
    MemberProfileUpdateInput,
    ProfileUpdateInput,
    StoreProfileUpdateInput
} from '../libs/types/member';
import Errors, { HttpCode, Message } from '../libs/Errors';
import AuthService from '../modules/Auth.service';
import { MemberType } from '../libs/enums/member.enum';
import { AUTH_TIMER } from '../libs/config';

const memberService = new MemberService()

const memberController: T = {};
const authService = new AuthService();
// React

// ==================== Signup ====================
memberController.signup = async (req: Request, res: Response) => {
    try {
        console.log('signup');
        const input: SignupInput = req.body
        const result: Member | Store = await memberService.signup(input);
        const token = await authService.createToken({
            _id: String(result._id),
            memberType: result.memberType
        });
        res.cookie("accessToken", token, {
            maxAge: AUTH_TIMER * 3600 * 1000, httpOnly: false,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        })

        res.json({ member: result });
    } catch (err) {
        console.log('Error, signup', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
}


// ==================== Login ====================

memberController.login = async (req: Request, res: Response) => {
    try {
        console.log("login");

        const input: ApiLoginInput = req.body;

        const result = await memberService.login(input);

        const token = await authService.createToken({
            _id: String((result as Member | Store)._id),
            memberType: input.memberType
        });

        res.cookie("accessToken", token, {
            maxAge: AUTH_TIMER * 3600 * 1000,
            httpOnly: false,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        res.status(HttpCode.OK).json({
            member: result
        });

    } catch (err) {
        console.log("Error, login", err);

        if (err instanceof Errors) {
            res.status(err.code).json(err);
        } else {
            res.status(Errors.standard.code).json(Errors.standard);
        }
    }
};

// ==================== Logout ====================

memberController.logout = (req: AuthenticatedRequest, res: Response) => {
    try {
        console.log("logout");
        res.clearCookie("accessToken", {
            httpOnly: true,
            path: "/",
        });
        res.status(HttpCode.OK).json({ logout: true })
    } catch (err) {
        console.log('Error, logout', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

// ==================== getMemberDetail ====================
memberController.getMemberDetail = async (req: AuthenticatedRequest, res: Response) => {
    try {
        console.log("getMemberDetail");
        const result = await memberService.getMemberDetail(req.member);

        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, getMemberDetail', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

// ==================== updateMember ====================
memberController.updateMember = async (req: AuthenticatedRequest, res: Response) => {
    try {
        console.log("updateMember");

        const input: ProfileUpdateInput = req.body;
        const files = req.files as unknown as Record<string, Express.Multer.File[]> | undefined;
        const memberImage = files?.memberImage?.[0];
        const storeImage = files?.storeImage?.[0];

        if (memberImage && storeImage) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRON);
        }

        if (req.member.memberType === MemberType.USER) {
            if (memberImage) (input as MemberProfileUpdateInput).memberImage = `/uploads/members/${memberImage.filename}`;
        } else if (req.member.memberType === MemberType.SHOP) {
            if (storeImage) (input as StoreProfileUpdateInput).storeImage = `/uploads/members/${storeImage.filename}`;
        }

        const result = await memberService.updateMember(req.member, input)

        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, updateMember', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

// ==================== getStores ====================
memberController.getStores = async (req: Request, res: Response) => {
    try {
        const stores = await memberService.getActiveStores();
        res.status(HttpCode.OK).json(stores);
    } catch (err) {
        console.log('Error, getStores', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.getStoreById = async (req: Request, res: Response) => {
    try {
        const store = await memberService.getStoreById(req.params.id);
        res.status(HttpCode.OK).json(store);
    } catch (err) {
        console.log('Error, getStoreById', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

// ==================== getTopStores ====================
memberController.getTopStores = async (req: Request, res: Response) => {
    try {
        console.log("getTopStores");
        const result = await memberService.getTopStores();

        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, getTopStores', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
}

// ==================== Verify Auth ====================

memberController.verifyAuth = async (
    req: ExtendedRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const token = req.cookies["accessToken"];
        if (token) req.member = await authService.checkAuth(token);

        if (!req.member) {
            throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
        }

        console.log(req.member)
        console.log(token)

        next();

    } catch (err) {
        console.log("Error, verifyAuth", err);

        if (err instanceof Errors) {
            res.status(err.code).json(err);
        } else {
            res.status(Errors.standard.code).json(Errors.standard);
        }
    }
};

// ==================== Verify Store ====================

memberController.verifyStore = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
) => {
    try {

        if (req.member?.memberType !== MemberType.SHOP) {
            throw new Errors(
                HttpCode.FORBIDDEN,
                Message.NOT_AUTHENTICATED
            );
        }

        const isActive = await memberService.isStoreActive(req.member._id);
        if (!isActive) {
            throw new Errors(
                HttpCode.FORBIDDEN,
                Message.INACTIVE_STORE
            );
        }

        next();

    } catch (err) {
        console.log("Error, verifyStore", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.retrieveAuth = async (
    req: ExtendedRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const token = req.cookies["accessToken"];
        if (token) req.member = await authService.checkAuth(token);

        next();
    } catch (err) {
        console.log('Error, retrieveAuth', err);
        next();
    }
}
export default memberController;
