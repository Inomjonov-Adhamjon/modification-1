import { Types } from "mongoose"
import { OrderStatus, StoreOrderStatus } from "../enums/order.enum";

export interface Order {
    _id: Types.ObjectId;
    orderTotal: number;
    orderDelivery: number;
    orderStatus: OrderStatus;
    storeOrderStatus: StoreOrderStatus;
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

export interface OrderInquiry {
    page: number;
    limit: number;
    orderStatus?: OrderStatus;
}

export interface OrderUpdateInput {
    orderId: string;
    orderStatus: OrderStatus;
}
