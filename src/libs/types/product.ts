import { Types } from "mongoose";
import { ProductStatus, ProductType, ProductUnit } from "../enums/products.enum";

export interface Product {
    _id: Types.ObjectId;
    storeId: Types.ObjectId
    couponId?: Types.ObjectId | null;
    productStatus: ProductStatus;
    productType: ProductType;
    productName: string;
    productPrice: number;
    productLeftCount: number;
    productUnit: ProductUnit;
    productDesc?: string;
    productImages: string[];
    productViews: number;
}

export interface ProductInput {
    storeId?: Types.ObjectId
    couponId?: string | Types.ObjectId | null;
    productStatus?: ProductStatus;
    productType: ProductType;
    productName: string;
    productPrice: number;
    productLeftCount: number;
    productUnit?: ProductUnit;
    productDesc?: string;
    productImages?: string[];
    productViews?: number;

}

export interface StoreProductUpdateInput {
    couponId?: string | Types.ObjectId | null;
    productName?: string;
    productPrice?: number;
    productLeftCount?: number;
    productDesc?: string;
    productStatus?: ProductStatus;
}

export interface AdminProductUpdateInput {
    productName?: string;
    productPrice?: number;
    productLeftCount?: number;
    productDesc?: string;
    couponId?: string | Types.ObjectId | null;
    productStatus?: ProductStatus;
}


export interface ProductInquiry {
    order: string;
    page: number;
    limit: number;
    storeId?: string;
    productType?: ProductType;
    search?: string
}
