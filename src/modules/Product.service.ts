import { shapeIntoMongooseObjectId } from "../libs/config";
import { ProductStatus } from "../libs/enums/products.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import { Product, ProductInput, ProductInquiry } from "../libs/types/product";
import ProductModel from "../schema/Product.model";
import StoreModel from "../schema/Store.model";

class ProductService {
    private readonly productModel;

    constructor() {
        this.productModel = ProductModel;
    }
    //  SSR

    public async getAllProducts(): Promise<Product[]> {

        const result = await this.productModel
            .find()
            .populate({ path: 'storeId', model: StoreModel, select: 'storeName' })
            .exec()
        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        // console.log("result:", result);
        return result as unknown as Product[]

    }

    public async updateChosenProduct(id: string, input: ProductInput): Promise<Product> {

        id = shapeIntoMongooseObjectId(id);
        const result = await this.productModel
            .findOneAndUpdate({ _id: id }, input, { new: true })
            .exec()
        if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

        console.log("result:", result);
        return result as unknown as Product

    }


    public async createNewProduct(input: ProductInput, storeId: string): Promise<Product> {

        try {
            // Always use the authenticated store ID, never a storeId supplied in the body.
            return await this.productModel.create({ ...input, storeId }) as unknown as Product
        } catch (err) {
            console.log("error:  model:createNewProduct", err)
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    public async getStoreProducts(storeId: string): Promise<Product[]> {
        return await this.productModel.find({ storeId }).lean<Product[]>().exec();
    }


    //  SPA

    public async getProducts(inquiry: ProductInquiry): Promise<Product[]> {

        const match: T = { productStatus: ProductStatus.ACTIVE };

        if (inquiry.productType)
            match.productType = inquiry.productType
        if (inquiry.search)
            match.productName = { $regex: new RegExp(inquiry.search, "i") };

        const sort: T = inquiry.order === "productPrice"
            ? { [inquiry.order]: 1 }
            : { [inquiry.order]: -1 };

        const result = await this.productModel
            .aggregate([
                { $match: match },
                { $sort: sort },
                { $skip: (inquiry.page * 1 - 1) * inquiry.limit },
                { $limit: inquiry.limit * 1 },
            ])
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return result
    };
}

export default ProductService;
