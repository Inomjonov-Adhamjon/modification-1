import mongoose, { Schema } from "mongoose";
import { OrderStatus, StoreOrderStatus } from "../libs/enums/order.enum"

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
