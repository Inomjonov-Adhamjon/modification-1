export const AUTH_TIMER = Number(process.env.AUTH_TIMER) || 24;
export const ORDER_DELIVERY_FEE = 5;
export const FREE_DELIVERY_THRESHOLD = 50;

export const MORGAN_FORMAT = `:method :url :response-time [:status] \n`


import mongoose from 'mongoose';
export const shapeIntoMongooseObjectId = (target: any) => {
    return typeof target === 'string' ? new mongoose.Types.ObjectId(target) : target;
}
