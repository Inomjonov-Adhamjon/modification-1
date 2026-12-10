import mongoose, { Schema } from "mongoose";
import { OrderStatus, StoreOrderStatus } from "../libs/enums/order.enum"
import { CouponDiscountType } from "../libs/enums/coupon.enum";

const orderSchema = new Schema(
    {
        orderTotal: {
            type: Number,
            required: true,
        },

        orderDelivery: {
            type: Number,
            required: true,
        },

        orderSubtotal: {
            type: Number,
            required: true,
        },

        orderDiscount: {
            type: Number,
            default: 0,
            min: 0,
        },

        couponId: {
            type: Schema.Types.ObjectId,
            ref: "Coupon",
        },

        couponCode: {
            type: String,
        },

        couponDiscountType: {
            type: String,
            enum: CouponDiscountType,
        },

        orderStatus: {
            type: String,
            enum: OrderStatus,
            default: OrderStatus.PAUSE,
        },

        storeOrderStatus: {
            type: String,
            enum: StoreOrderStatus,
            default: StoreOrderStatus.PAUSE,
        },

        storePointsAwarded: {
            type: Boolean,
            default: false,
        },

        memberId: {
            type: Schema.Types.ObjectId,
            required: true,
            ref: "member",
        },

        storeId: {
            type: Schema.Types.ObjectId,
            required: true,
            ref: "store",
        },
    },
    { timestamps: true }
);

export default mongoose.model("Order", orderSchema);
