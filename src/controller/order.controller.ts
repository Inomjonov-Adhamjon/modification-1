import Errors, { HttpCode } from "../libs/Errors";
import { T } from "../libs/types/common";
import { AuthenticatedRequest } from "../libs/types/member";
import { Response } from "express";
import OrderService from "../modules/Order.service"
import { OrderStatus, StoreOrderStatus } from "../libs/enums/order.enum";
import { OrderInquiry, OrderUpdateInput } from "../libs/types/order";

const orderService = new OrderService();

const orderController: T = {};

orderController.createOrder = async (req: AuthenticatedRequest, res: Response) => {
    try {
        console.log("createOrder");

        const result = await orderService.createOrder(req.member, req.body);

        res.status(HttpCode.OK).json({ result })
    } catch (err) {
        console.log('Error, createOrder', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
}
orderController.getMyOrders = async (req: AuthenticatedRequest, res: Response) => {
    try {
        console.log("getMyOrders");
        const { page, limit, orderStatus } = req.query;

        const inquiry: OrderInquiry = {
            page: Number(page),
            limit: Number(limit),
        };
        if (orderStatus) inquiry.orderStatus = orderStatus as OrderStatus;

        console.log("inquiry:", inquiry)
        const result = await orderService.getMyOrders(req.member, inquiry);

        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, getMyOrders', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

orderController.updateOrder = async (req: AuthenticatedRequest, res: Response) => {
    try {
        console.log("updateOrder");

        const input: OrderUpdateInput = req.body;

        const result = await orderService.updateOrder(req.member, input)

        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, updateOrder', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

// Store
orderController.getStoreOrders = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const orders = await orderService.getStoreOrders(req.member._id);
        res.status(HttpCode.OK).json(orders);
    } catch (err) {
        console.log('Error, getStoreOrders', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
}

orderController.updateStoreOrderStatus = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const { storeOrderStatus } = req.body;
        const order = await orderService.updateStoreOrderStatus(
            req.member._id,
            req.params.id as string,
            storeOrderStatus as StoreOrderStatus
        );
        res.status(HttpCode.OK).json({ order });
    } catch (err) {
        console.log('Error, updateStoreOrderStatus', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
}

export default orderController;
