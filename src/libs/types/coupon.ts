import { Types } from "mongoose";
import { CouponDiscountType, CouponStatus } from "../enums/coupon.enum";

export interface Coupon {
    _id: Types.ObjectId;
    storeId: Types.ObjectId;
    couponName: string;
    couponDesc?: string;
    couponCode: string;
    couponImage: string[];
    discountType: CouponDiscountType;
    discountValue: number;
    minimumOrderAmount: number;
    startDate: Date;
    expiryDate: Date;
    usageLimit: number;
    usageCount: number;
    couponStatus: CouponStatus;
    createdAt: Date;
    updatedAt: Date;
}

export type PublicCoupon = Omit<Coupon, "usageCount">;

export interface CouponInput {
    couponName?: string;
    couponDesc?: string;
    couponCode?: string;
    couponImage?: string[];
    discountType?: CouponDiscountType;
    discountValue?: number | string;
    minimumOrderAmount?: number | string;
    startDate?: Date | string;
    expiryDate?: Date | string;
    usageLimit?: number | string;
}

export type CouponUpdateInput = Partial<CouponInput> & {
    couponStatus?: CouponStatus;
};

export interface CouponUsage {
    _id: Types.ObjectId;
    couponId: Types.ObjectId;
    memberId: Types.ObjectId;
    storeId: Types.ObjectId;
    orderId: Types.ObjectId;
    discountAmount: number;
    usedAt: Date;
}
