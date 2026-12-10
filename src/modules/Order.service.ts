import { FREE_DELIVERY_THRESHOLD, ORDER_DELIVERY_FEE, shapeIntoMongooseObjectId } from "../libs/config";
import { MemberType } from "../libs/enums/member.enum";
import { ProductStatus } from "../libs/enums/products.enum";
import { OrderStatus, StoreOrderStatus } from "../libs/enums/order.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import { AuthIdentity } from "../libs/types/member";
import {
    CreateOrderRequest,
    Order,
    OrderCreationInput,
    OrderInquiry,
    OrderItemInput,
    OrderUpdateInput,
} from "../libs/types/order";
import MemberModel from "../schema/Member.model";
import OrderModel from "../schema/Order.model";
import OrderItemModel from "../schema/OrderItem.model";
import ProductModel from "../schema/Product.model";
import StoreModel from "../schema/Store.model";
import mongoose, { ClientSession, Types } from "mongoose";
import CouponService, { CouponOrderApplication } from "./Coupon.service";

interface StoreOrderInput {
    storeId: Types.ObjectId;
    items: OrderItemInput[];
    amount: number;
    couponCode?: string;
}

class OrderService {
    private readonly orderModel;
    private readonly orderItemModel;
    private readonly couponService;

    constructor() {
        this.orderModel = OrderModel;
        this.orderItemModel = OrderItemModel;
        this.couponService = new CouponService();
    }

    public async createOrder(
        member: AuthIdentity,
        input: OrderCreationInput
    ): Promise<Order[]> {
        if (member.memberType !== MemberType.USER) {
            throw new Errors(HttpCode.FORBIDDEN, Message.USER_ONLY_ORDER);
        }

        const items = Array.isArray(input)
            ? input
            : (input as CreateOrderRequest | null)?.items;
        const couponsByStore = Array.isArray(input)
            ? {}
            : (input as CreateOrderRequest | null)?.couponsByStore ?? {};

        if (!Array.isArray(items) || items.length === 0 ||
            !couponsByStore || typeof couponsByStore !== "object" ||
            Array.isArray(couponsByStore)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }

        for (const [storeId, couponCode] of Object.entries(couponsByStore)) {
            if (!Types.ObjectId.isValid(storeId) ||
                typeof couponCode !== "string" || !couponCode.trim()) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
            }
        }

        const storeOrders = new Map<string, StoreOrderInput>();

        for (const item of items) {
            if (!item || !Number.isFinite(item.itemQuantity) || item.itemQuantity <= 0) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
            }

            const productId = String(item.productId);
            if (!Types.ObjectId.isValid(productId)) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
            }

            const product = await ProductModel.findOne({
                _id: productId,
                productStatus: ProductStatus.ACTIVE,
            }).exec();

            if (!product || !Number.isFinite(product.productPrice) || product.productPrice <= 0 ||
                product.productLeftCount < item.itemQuantity) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
            }

            const storeId = product.storeId as Types.ObjectId;
            const storeKey = String(storeId);
            const storeOrder = storeOrders.get(storeKey) ?? {
                storeId,
                items: [],
                amount: 0,
            };

            storeOrder.items.push({
                itemQuantity: item.itemQuantity,
                itemPrice: product.productPrice,
                productId,
            });
            storeOrder.amount += product.productPrice * item.itemQuantity;
            storeOrders.set(storeKey, storeOrder);
        }

        for (const [storeId, couponCode] of Object.entries(couponsByStore)) {
            const storeOrder = storeOrders.get(storeId);
            if (!storeOrder) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
            }
            storeOrder.couponCode = couponCode;
        }

        const memberId = shapeIntoMongooseObjectId(member._id);
        const orders: Order[] = [];

        try {
            if ([...storeOrders.values()].some(storeOrder => storeOrder.couponCode)) {
                const session = await mongoose.startSession();
                try {
                    await session.withTransaction(async () => {
                        const transactionOrders: Order[] = [];
                        for (const storeOrder of storeOrders.values()) {
                            transactionOrders.push(
                                await this.createStoreOrder(storeOrder, memberId, session)
                            );
                        }
                        orders.splice(0, orders.length, ...transactionOrders);
                    });
                } finally {
                    await session.endSession();
                }
            } else {
                for (const storeOrder of storeOrders.values()) {
                    orders.push(await this.createStoreOrder(storeOrder, memberId));
                }
            }

            return orders;
        } catch (err) {
            console.log("Error, model: createOrder", err);
            if (err instanceof Errors) throw err;
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    private async createStoreOrder(
        storeOrder: StoreOrderInput,
        memberId: Types.ObjectId,
        session?: ClientSession
    ): Promise<Order> {
        const delivery = storeOrder.amount > FREE_DELIVERY_THRESHOLD
            ? 0
            : ORDER_DELIVERY_FEE;
        let couponApplication: CouponOrderApplication | undefined;

        if (storeOrder.couponCode) {
            if (!session) {
                throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.SOMETHING_WENT_WRON);
            }
            couponApplication = await this.couponService.prepareCouponForOrder(
                storeOrder.storeId,
                memberId,
                storeOrder.couponCode,
                storeOrder.amount,
                delivery,
                session
            );
        }

        const orderInput = {
            orderSubtotal: storeOrder.amount,
            orderDiscount: couponApplication?.discountAmount ?? 0,
            orderTotal: storeOrder.amount + delivery - (couponApplication?.discountAmount ?? 0),
            orderDelivery: delivery,
            ...(couponApplication && {
                couponId: couponApplication.couponId,
                couponCode: couponApplication.couponCode,
                couponDiscountType: couponApplication.discountType,
            }),
            memberId,
            storeId: storeOrder.storeId,
        };
        const newOrder = session
            ? (await this.orderModel.create([orderInput], { session }))[0]
            : await this.orderModel.create(orderInput);
        const savedOrder = newOrder as unknown as Order;

        await this.recordOrderItem(savedOrder._id, storeOrder.items, session);

        if (couponApplication && session) {
            await this.couponService.recordCouponUsage(
                couponApplication,
                memberId,
                storeOrder.storeId,
                savedOrder._id,
                session
            );
        }

        return savedOrder;
    }

    private async recordOrderItem(
        orderId: Types.ObjectId,
        input: OrderItemInput[],
        session?: ClientSession
    ): Promise<void> {
        const orderItems = input.map(item => ({
            itemQuantity: item.itemQuantity,
            itemPrice: item.itemPrice,
            orderId,
            productId: shapeIntoMongooseObjectId(String(item.productId)),
        }));

        if (session) {
            await this.orderItemModel.create(orderItems, { session });
        } else {
            await this.orderItemModel.create(orderItems);
        }
    }

    public async getMyOrders(
        member: AuthIdentity,
        inquiry: OrderInquiry
    ): Promise<T[]> {

        if (member.memberType !== MemberType.USER) {
            throw new Errors(HttpCode.FORBIDDEN, Message.NOT_AUTHENTICATED);
        }

        if (!Number.isInteger(inquiry.page) || inquiry.page < 1 ||
            !Number.isInteger(inquiry.limit) || inquiry.limit < 1) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ORDER_INQUIRY);
        }

        if (inquiry.orderStatus && !Object.values(OrderStatus).includes(inquiry.orderStatus)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_ORDER_INQUIRY);
        }

        const memberId = shapeIntoMongooseObjectId(member._id);

        const matches: T = { memberId };
        if (inquiry.orderStatus) matches.orderStatus = inquiry.orderStatus;

        const result = await this.orderModel.aggregate([
            { $match: matches },
            { $sort: { updatedAt: -1 } },
            { $skip: (inquiry.page - 1) * inquiry.limit },
            { $limit: inquiry.limit },
            {
                $lookup: {
                    from: "orderItems",
                    localField: "_id",
                    foreignField: "orderId",
                    as: "orderItems"
                },

            },
            {
                $lookup: {
                    from: "products",
                    localField: "orderItems.productId",
                    foreignField: "_id",
                    as: "productData"
                },

            },
            {
                $lookup: {
                    from: "coupons",
                    localField: "couponId",
                    foreignField: "_id",
                    as: "couponData",
                },
            },
            {
                $addFields: {
                    couponDiscountType: {
                        $ifNull: [
                            "$couponDiscountType",
                            { $arrayElemAt: ["$couponData.discountType", 0] },
                        ],
                    },
                },
            },
            { $project: { couponData: 0 } },
        ])
            .exec();

        return result
    };

    public async updateOrder(
        member: AuthIdentity,
        input: OrderUpdateInput,
    ): Promise<Order> {
        if (member.memberType !== MemberType.USER) {
            throw new Errors(HttpCode.FORBIDDEN, Message.USER_ONLY_ORDER);
        }

        if (!input || !Types.ObjectId.isValid(input.orderId) ||
            !Object.values(OrderStatus).includes(input.orderStatus)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }

        const result = await this.orderModel
            .findOneAndUpdate(
                {
                    memberId: shapeIntoMongooseObjectId(member._id),
                    _id: shapeIntoMongooseObjectId(input.orderId),
                },
                { orderStatus: input.orderStatus },
                { new: true, runValidators: true },
            )
            .exec() as unknown as Order | null;

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return result;
    }


    // store
    public async getStoreOrders(storeId: string): Promise<T[]> {
        const storeObjectId = shapeIntoMongooseObjectId(storeId);
        const orders = await this.orderModel
            .find({ storeId: storeObjectId })
            .populate({
                path: "memberId",
                model: MemberModel,
                select: "memberName memberPhone memberAddress",
            })
            .sort({ createdAt: -1 })
            .exec();

        const orderIds = orders.map(order => order._id);
        const items = await this.orderItemModel
            .find({ orderId: { $in: orderIds } })
            .exec();
        const productIds = items.map(item => item.productId);
        const products = await ProductModel.find({ _id: { $in: productIds } }).exec();

        return orders.map(order => {
            const orderData = order.toObject() as T;
            const orderItems = items.filter(item => String(item.orderId) === String(order._id));
            const orderProductIds = orderItems.map(item => String(item.productId));

            orderData.orderItems = orderItems;
            orderData.productData = products.filter(product =>
                orderProductIds.includes(String(product._id))
            );
            return orderData;
        });
    }

    public async updateStoreOrderStatus(
        storeId: string,
        orderId: string,
        storeOrderStatus: StoreOrderStatus
    ): Promise<Order> {
        if (!Types.ObjectId.isValid(orderId)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }

        if (!Object.values(StoreOrderStatus).includes(storeOrderStatus)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }

        const orderFilter = {
            _id: shapeIntoMongooseObjectId(orderId),
            storeId: shapeIntoMongooseObjectId(storeId),
        };
        let order: Order | null;

        if (storeOrderStatus === StoreOrderStatus.FINISH) {
            order = await this.orderModel.findOneAndUpdate(
                { ...orderFilter, storePointsAwarded: { $ne: true } },
                {
                    storeOrderStatus,
                    storePointsAwarded: true,
                },
                { new: true, runValidators: true }
            ).exec() as unknown as Order | null;

            if (order) {
                const store = await StoreModel.findByIdAndUpdate(
                    orderFilter.storeId,
                    { $inc: { storePoints: 1 } },
                    { new: true }
                ).exec();

                if (!store) {
                    throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.SOMETHING_WENT_WRON);
                }
            } else {
                order = await this.orderModel.findOneAndUpdate(
                    orderFilter,
                    { storeOrderStatus },
                    { new: true, runValidators: true }
                ).exec() as unknown as Order | null;
            }
        } else {
            order = await this.orderModel.findOneAndUpdate(
                orderFilter,
                { storeOrderStatus },
                { new: true, runValidators: true }
            ).exec() as unknown as Order | null;
        }

        if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        if (storeOrderStatus === StoreOrderStatus.FINISH) {
            const orderItems = await this.orderItemModel
                .find({ orderId: order._id })
                .exec();

            await Promise.all(orderItems.map(item =>
                ProductModel.findByIdAndUpdate(
                    item.productId,
                    { $inc: { productLeftCount: -item.itemQuantity } }
                ).exec()
            ));
        }

        return order;
    }
}

export default OrderService;
