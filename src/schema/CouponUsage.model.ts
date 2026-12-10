import mongoose, { Schema } from "mongoose";

const couponUsageSchema = new Schema(
    {
        couponId: {
            type: Schema.Types.ObjectId,
            ref: "Coupon",
            required: true,
        },
        memberId: {
            type: Schema.Types.ObjectId,
            ref: "member",
            required: true,
        },
        storeId: {
            type: Schema.Types.ObjectId,
            ref: "store",
            required: true,
        },
        orderId: {
            type: Schema.Types.ObjectId,
            ref: "Order",
            required: true,
            unique: true,
        },
        discountAmount: {
            type: Number,
            required: true,
            min: 0,
        },
        usedAt: {
            type: Date,
            default: Date.now,
            required: true,
        },
    },
    { timestamps: true, collection: "couponUsages" }
);

couponUsageSchema.index({ couponId: 1, memberId: 1 }, { unique: true });

export default mongoose.model("CouponUsage", couponUsageSchema);
