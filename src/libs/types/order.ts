import { Types } from "mongoose"
import { OrderStatus, StoreOrderStatus } from "../enums/order.enum";
import { CouponDiscountType } from "../enums/coupon.enum";

export interface Order {
    _id: Types.ObjectId;
    orderTotal: number;
    orderDelivery: number;
    orderSubtotal: number;
    orderDiscount: number;
    couponId?: Types.ObjectId;
    couponCode?: string;
    couponDiscountType?: CouponDiscountType;
    orderStatus: OrderStatus;
    storeOrderStatus: StoreOrderStatus;
    storePointsAwarded?: boolean;
    memberId: Types.ObjectId;
    storeId: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export interface OrderItemInput {
    itemQuantity: number;
    productId: string | Types.ObjectId;
    itemPrice?: number;
    orderId?: Types.ObjectId;
}

export interface CreateOrderRequest {
    items: OrderItemInput[];
    couponsByStore?: Record<string, string>;
}

export type OrderCreationInput = OrderItemInput[] | CreateOrderRequest;

export interface OrderInquiry {
    page: number;
    limit: number;
    orderStatus?: OrderStatus;
}

export interface OrderUpdateInput {
    orderId: string;
    orderStatus: OrderStatus;
}
