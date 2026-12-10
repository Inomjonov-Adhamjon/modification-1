import mongoose, { Schema } from "mongoose";
import { ProductStatus, ProductType, ProductUnit } from "../libs/enums/products.enum";

const productSchema = new Schema({
    productStatus: {
        type: String,
        enum: ProductStatus,
        default: ProductStatus.PAUSE,
    },

    productType: {
        type: String,
        enum: ProductType,
        required: true,
    },

    productName: {
        type: String,
        required: true,
    },

    productPrice: {
        type: Number,
        required: true,
    },

    productLeftCount: {
        type: Number,
        required: true,
    },

    productUnit: {
        type: String,
        enum: ProductUnit,
        default: ProductUnit.KG
    },

    productDesc: {
        type: String,
    },

    productImages: {
        type: [String],
        default: []
    },

    productViews: {
        type: Number,
        default: 0,
    },

    storeId: {
        type: Schema.Types.ObjectId,
        ref: "store",
        required: true,
    },
    couponId: {
        type: Schema.Types.ObjectId,
        ref: "Coupon",
        default: null,
    }
}, { timestamps: true });

productSchema.index(
    { productName: 1, storeId: 1, productUnit: 1 },
    { unique: true }
);


export default mongoose.model('product', productSchema)
