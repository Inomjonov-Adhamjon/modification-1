import { FREE_DELIVERY_THRESHOLD, ORDER_DELIVERY_FEE, shapeIntoMongooseObjectId } from "../libs/config";
import { MemberType } from "../libs/enums/member.enum";
import { ProductStatus } from "../libs/enums/products.enum";
import { OrderStatus, StoreOrderStatus } from "../libs/enums/order.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import { AuthIdentity } from "../libs/types/member";
import { Order, OrderInquiry, OrderItemInput, OrderUpdateInput } from "../libs/types/order";
import MemberModel from "../schema/Member.model";
import OrderModel from "../schema/Order.model";
import OrderItemModel from "../schema/OrderItem.model";
import ProductModel from "../schema/Product.model";
import { Types } from "mongoose";

class OrderService {
    private readonly orderModel;
    private readonly orderItemModel;

    constructor() {
        this.orderModel = OrderModel;
        this.orderItemModel = OrderItemModel;
    }

    public async createOrder(
        member: AuthIdentity,
        input: OrderItemInput[]
    ): Promise<Order[]> {
        if (member.memberType !== MemberType.USER) {
            throw new Errors(HttpCode.FORBIDDEN, Message.USER_ONLY_ORDER);
        }

        if (!Array.isArray(input) || input.length === 0) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }

        const storeOrders = new Map<string, {
            storeId: Types.ObjectId;
            items: OrderItemInput[];
            amount: number;
        }>();

        for (const item of input) {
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

            item.itemPrice = product.productPrice;
            item.productId = productId;
            storeOrder.items.push(item);
            storeOrder.amount += product.productPrice * item.itemQuantity;
            storeOrders.set(storeKey, storeOrder);
        }

        const memberId = shapeIntoMongooseObjectId(member._id);
        const orders: Order[] = [];

        try {
            for (const storeOrder of storeOrders.values()) {
                const delivery = storeOrder.amount > FREE_DELIVERY_THRESHOLD
                    ? 0
                    : ORDER_DELIVERY_FEE;

                const newOrder = await this.orderModel.create({
                    orderTotal: storeOrder.amount + delivery,
                    orderDelivery: delivery,
                    memberId,
                    storeId: storeOrder.storeId,
                }) as unknown as Order;

                await this.recordOrderItem(newOrder._id, storeOrder.items);
                orders.push(newOrder);
            }

            return orders;
        } catch (err) {
            console.log("Error, model: createOrder", err);
            if (err instanceof Errors) throw err;
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    private async recordOrderItem(orderId: Types.ObjectId, input: OrderItemInput[]): Promise<void> {
        const promisedList = input.map(async (item: OrderItemInput) => {
            item.orderId = orderId;
            item.productId = shapeIntoMongooseObjectId(item.productId);
            await this.orderItemModel.create(item);
        });

        await Promise.all(promisedList);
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

        const order = await this.orderModel.findOneAndUpdate(
            {
                _id: shapeIntoMongooseObjectId(orderId),
                storeId: shapeIntoMongooseObjectId(storeId),
            },
            { storeOrderStatus },
            { new: true, runValidators: true }
        ).exec() as unknown as Order | null;

        if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return order;
    }
}

export default OrderService;
