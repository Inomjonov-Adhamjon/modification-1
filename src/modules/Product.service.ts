import { shapeIntoMongooseObjectId } from "../libs/config";
import { ProductStatus } from "../libs/enums/products.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import { AdminProductUpdateInput, Product, ProductInput, ProductInquiry, StoreProductUpdateInput } from "../libs/types/product";
import { Types } from "mongoose";
import ProductModel from "../schema/Product.model";
import StoreModel from "../schema/Store.model";
import CouponModel from "../schema/Coupon.model";
import { CouponStatus } from "../libs/enums/coupon.enum";
import { ViewInput } from "../libs/types/view";
import { ViewGroup } from "../libs/enums/view.enum";
import ViewService from "./View.service";
import { AuthIdentity } from "../libs/types/member";

class ProductService {
    private readonly productModel;
    public viewService

    constructor() {
        this.productModel = ProductModel;
        this.viewService = new ViewService();
    }

    private async validateProductCoupon(couponId: unknown, storeId: string): Promise<void> {
        if (couponId === undefined || couponId === null || couponId === "") return;
        if (!Types.ObjectId.isValid(String(couponId))) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_COUPON_INPUT);
        }
        const coupon = await CouponModel.findOne({
            _id: couponId,
            storeId: shapeIntoMongooseObjectId(storeId),
            couponStatus: CouponStatus.ACTIVE,
            startDate: { $lte: new Date() },
            expiryDate: { $gte: new Date() },
            $expr: { $lt: ["$usageCount", "$usageLimit"] },
        }).select("_id").lean().exec();
        if (!coupon) throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_NOT_AVAILABLE);
    }

    private couponPopulate() {
        const now = new Date();
        return {
            path: "couponId",
            model: CouponModel,
            match: {
                couponStatus: CouponStatus.ACTIVE,
                startDate: { $lte: now },
                expiryDate: { $gte: now },
            },
            select: "discountType discountValue couponCode couponName minimumOrderAmount",
        };
    }
    //  SSR

    public async getAllProducts(): Promise<Product[]> {

        const result = await this.productModel
            .find()
            .populate({ path: 'storeId', model: StoreModel, select: 'storeName' })
            .populate(this.couponPopulate())
            .exec()
        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        // console.log("result:", result);
        return result as unknown as Product[]

    }

    public async getAdminCoupons() {
        const now = new Date();
        return CouponModel.find({
            couponStatus: CouponStatus.ACTIVE,
            startDate: { $lte: now },
            expiryDate: { $gte: now },
            $expr: { $lt: ["$usageCount", "$usageLimit"] },
        }).select("couponName couponCode storeId").lean().exec();
    }

    public async updateChosenProduct(id: string, input: AdminProductUpdateInput): Promise<Product> {
        if (!Types.ObjectId.isValid(id)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_PRODUCT_ID);
        }

        const product = await this.productModel.findById(id).select("storeId").lean().exec();
        if (!product) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        const update: AdminProductUpdateInput = {};
        if (input.productName !== undefined) {
            if (typeof input.productName !== "string" || !input.productName.trim()) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
            }
            update.productName = input.productName.trim();
        }
        if (input.productDesc !== undefined) {
            if (typeof input.productDesc !== "string") {
                throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
            }
            update.productDesc = input.productDesc.trim();
        }
        for (const field of ["productPrice", "productLeftCount"] as const) {
            const value = input[field];
            if (value !== undefined) {
                if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
                    throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
                }
                update[field] = value;
            }
        }
        if (input.productStatus !== undefined) {
            if (!Object.values(ProductStatus).includes(input.productStatus)) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
            }
            update.productStatus = input.productStatus;
        }
        if (input.couponId !== undefined) {
            await this.validateProductCoupon(input.couponId, String(product.storeId));
            update.couponId = input.couponId || null;
        }
        if (Object.keys(update).length === 0) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }

        const result = await this.productModel.findByIdAndUpdate(
            id,
            update,
            { new: true, runValidators: true }
        ).populate(this.couponPopulate()).exec();
        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return result as unknown as Product;

    }


    //  SPA

    public async getProducts(inquiry: ProductInquiry): Promise<Product[]> {

        const match: T = { productStatus: ProductStatus.ACTIVE };

        if (inquiry.storeId !== undefined) {
            if (!/^[0-9a-f]{24}$/i.test(inquiry.storeId)) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_STORE_ID);
            }
            match.storeId = new Types.ObjectId(inquiry.storeId);
        }
        if (inquiry.productType)
            match.productType = inquiry.productType
        if (inquiry.search)
            match.productName = { $regex: new RegExp(inquiry.search, "i") };

        const sort: T = inquiry.order === "productPrice"
            ? { [inquiry.order]: 1 }
            : { [inquiry.order]: -1 };

        const result = await this.productModel.find(match)
            .sort(sort)
            .skip((inquiry.page * 1 - 1) * inquiry.limit)
            .limit(inquiry.limit * 1)
            .populate(this.couponPopulate())
            .lean()
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return result as unknown as Product[]
    };

    public async getProductsForCoupon(couponId: string, inquiry: ProductInquiry): Promise<Product[]> {
        if (!Types.ObjectId.isValid(couponId)) {
            throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);
        }

        const coupon = await CouponModel.findById(couponId).lean().exec();
        if (!coupon) {
            throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);
        }

        const now = new Date();
        if (coupon.couponStatus !== CouponStatus.ACTIVE ||
            coupon.startDate > now || coupon.expiryDate < now ||
            coupon.usageCount >= coupon.usageLimit) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_NOT_AVAILABLE);
        }

        const match: T = {
            couponId: coupon._id,
            storeId: coupon.storeId,
            productStatus: ProductStatus.ACTIVE,
        };
        if (inquiry.search) {
            match.productName = { $regex: new RegExp(inquiry.search, "i") };
        }

        const sort: T = inquiry.order === "productPrice"
            ? { [inquiry.order]: 1 }
            : { [inquiry.order]: -1 };

        const result = await this.productModel.find(match)
            .sort(sort)
            .skip((inquiry.page * 1 - 1) * inquiry.limit)
            .limit(inquiry.limit * 1)
            .populate(this.couponPopulate())
            .lean()
            .exec();

        return (result ?? []) as unknown as Product[];
    }

    public async getProduct(
        member: AuthIdentity | null,
        id: string
    ): Promise<Product> {
        if (!Types.ObjectId.isValid(id)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_PRODUCT_ID);
        }

        const productId = shapeIntoMongooseObjectId(id);

        const product = await this.productModel.findOne({
            _id: productId,
            productStatus: ProductStatus.ACTIVE
        }).populate(this.couponPopulate()).exec() as unknown as Product | null;

        if (!product) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND)


        if (member) {
            const input: ViewInput = {
                memberId: shapeIntoMongooseObjectId(member._id),
                memberType: member.memberType,
                viewRefId: productId,
                viewGroup: ViewGroup.PRODUCT
            }

            // The unique view index makes this insert the once-per-viewer check.
            const inserted = await this.viewService.insertMemberView(input);
            if (inserted) {
                const updatedProduct = await this.productModel
                    .findByIdAndUpdate(
                        productId,
                        { $inc: { productViews: 1 } },
                        { new: true }
                    ).exec() as unknown as Product | null;
                return updatedProduct ?? product;
            }
        }

        return product
    }




    // Store Products

     public async createNewProduct(input: ProductInput, storeId: string): Promise<Product> {

        await this.validateProductCoupon(input.couponId, storeId);
        try {
            // Always use the authenticated store ID, never a storeId supplied in the body.
            return await this.productModel.create({
                ...input,
                couponId: input.couponId || null,
                storeId,
            }) as unknown as Product
        } catch (err) {
            console.log("error:  model:createNewProduct", err)
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    public async getStoreProducts(storeId: string): Promise<Product[]> {
        return await this.productModel.find({ storeId }).populate(this.couponPopulate()).lean<Product[]>().exec();
    }

    public async updateStoreProduct(
        storeId: string,
        productId: string,
        input: StoreProductUpdateInput
    ): Promise<Product> {
        await this.validateProductCoupon(input.couponId, storeId);
        if (Object.values(input).every(value => value === undefined)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }

        const result = await this.productModel.findOneAndUpdate(
            {
                _id: shapeIntoMongooseObjectId(productId),
                storeId: shapeIntoMongooseObjectId(storeId),
            },
            input,
            { new: true, runValidators: true }
        ).exec() as unknown as Product | null;

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return result;
    }
}

export default ProductService;
