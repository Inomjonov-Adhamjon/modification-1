import { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import { AuthenticatedRequest } from "../libs/types/member";
import CouponService from "../modules/Coupon.service";
import { CouponUpdateInput } from "../libs/types/coupon";

const couponService = new CouponService();
const couponController: T = {};

const couponInputFromBody = (body: Partial<CouponUpdateInput> = {}): CouponUpdateInput => ({
    couponName: body.couponName,
    couponDesc: body.couponDesc,
    couponCode: body.couponCode,
    discountType: body.discountType,
    discountValue: body.discountValue,
    minimumOrderAmount: body.minimumOrderAmount,
    startDate: body.startDate,
    expiryDate: body.expiryDate,
    usageLimit: body.usageLimit,
    couponImage: body.couponImage,
    couponStatus: body.couponStatus,
});

const couponInputFromRequest = (req: AuthenticatedRequest): CouponUpdateInput => {
    const input = couponInputFromBody(req.body ?? {});

    if (req.files?.length) {
        input.couponImage = req.files.map(file => `/uploads/coupons/${file.filename}`);
    }

    return input;
};

const respondWithError = (res: Response, error: unknown): void => {
    console.log("Error, couponController", error);
    if (error instanceof Errors) res.status(error.code).json(error);
    else res.status(Errors.standard.code).json(Errors.standard);
};

couponController.createCoupon = async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (req.files?.length !== 5) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_COUPON_INPUT);
        }

        const coupon = await couponService.createCoupon(
            req.member,
            couponInputFromRequest(req)
        );
        res.status(HttpCode.CREATED).json({ coupon });
    } catch (error) {
        respondWithError(res, error);
    }
};

couponController.getStoreCoupons = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const coupons = await couponService.getStoreCoupons(req.member);
        res.status(HttpCode.OK).json(coupons);
    } catch (error) {
        respondWithError(res, error);
    }
};

couponController.getAllCoupons = async (_req: Request, res: Response) => {
    try {
        const coupons = await couponService.getAllCoupons();
        res.render("coupons", { coupons });
    } catch (error) {
        respondWithError(res, error);
    }
};

couponController.updateAdminCoupon = async (req: Request, res: Response) => {
    try {
        const coupon = await couponService.updateAdminCoupon(
            req.params.id,
            couponInputFromBody(req.body ?? {})
        );
        res.status(HttpCode.OK).json({ coupon });
    } catch (error) {
        respondWithError(res, error);
    }
};

couponController.getPublicCoupons = async (_req: Request, res: Response) => {
    try {
        const coupons = await couponService.getPublicCoupons();
        res.status(HttpCode.OK).json(coupons);
    } catch (error) {
        respondWithError(res, error);
    }
};

couponController.getPublicCouponById = async (req: Request, res: Response) => {
    try {
        const coupon = await couponService.getPublicCouponById(req.params.couponId);
        res.status(HttpCode.OK).json(coupon);
    } catch (error) {
        respondWithError(res, error);
    }
};

couponController.updateCoupon = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const coupon = await couponService.updateCoupon(
            req.member,
            req.params.id,
            couponInputFromRequest(req)
        );
        res.status(HttpCode.OK).json({ coupon });
    } catch (error) {
        respondWithError(res, error);
    }
};

export default couponController;
