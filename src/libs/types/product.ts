import { ObjectId, Types } from "mongoose";
import { ProductStatus, ProductType, ProductUnit } from "../enums/products.enum";

export interface Product {
    _id: ObjectId;
    storeId: Types.ObjectId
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