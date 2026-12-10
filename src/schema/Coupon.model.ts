import mongoose, { Schema } from "mongoose";
import { CouponDiscountType, CouponStatus } from "../libs/enums/coupon.enum";

const couponSchema = new Schema(
    {
        storeId: {
            type: Schema.Types.ObjectId,
            ref: "store",
            required: true,
        },
        couponName: {
            type: String,
            required: true,
            trim: true,
        },
        couponDesc: {
            type: String,
            trim: true,
        },
        couponCode: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
        },
        couponImage: {
            type: [String],
            default: [],
        },
        discountType: {
            type: String,
            enum: CouponDiscountType,
            required: true,
        },
        discountValue: {
            type: Number,
            required: true,
            min: 0,
            default: 0,
        },
        minimumOrderAmount: {
            type: Number,
            required: true,
            min: 0,
        },
        startDate: {
            type: Date,
            required: true,
        },
        expiryDate: {
            type: Date,
            required: true,
        },
        usageLimit: {
            type: Number,
            required: true,
            min: 1,
        },
        usageCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        couponStatus: {
            type: String,
            enum: CouponStatus,
            default: CouponStatus.ACTIVE,
        },
    },
    { timestamps: true, collection: "coupons" }
);

couponSchema.index({ storeId: 1, couponCode: 1 }, { unique: true });

export default mongoose.model("Coupon", couponSchema);
