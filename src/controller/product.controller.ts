import { Request, Response } from 'express';
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import ProductService from '../modules/Product.service';
import { AuthenticatedRequest, ExtendedRequest } from '../libs/types/member';
import { AdminProductUpdateInput, ProductInput, ProductInquiry, StoreProductUpdateInput } from '../libs/types/product';
import { ProductType } from '../libs/enums/products.enum';


const productService = new ProductService();
const productController: T = {};

// SSR

productController.getAllProducts = async (req: Request, res: Response) => {
    try {
        console.log('getAllProducts');
        const [data, coupons] = await Promise.all([
            productService.getAllProducts(),
            productService.getAdminCoupons(),
        ]);

        res.render('products', { products: data, coupons })
        // res.json(data)
    } catch (err) {
        console.log('Error, getAllProducts', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

// update choosen product
productController.updateChosenProduct = async (req: Request, res: Response) => {
    try {
        console.log('updateChosenProduct');
        const id = req.params.id;
        const result = await productService.updateChosenProduct(id as string, req.body as AdminProductUpdateInput);

        res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
        console.log('Error, updateChosenProduct', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};





// ==================== SPA ====================

productController.getProducts = async (req: Request, res: Response) => {
    try {
        console.log('getProducts');
        const { page, limit, order, productType, search, storeId } = req.query;
        const inquiry: ProductInquiry = {
            order: String(order),
            page: Number(page),
            limit: Number(limit),
        };
        if (storeId !== undefined) inquiry.storeId = String(storeId);
        if (productType) {
            inquiry.productType = productType as ProductType;
        }
        if (search) inquiry.search = String(search)

        const result = await productService.getProducts(inquiry);

        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, getProducts', err);
        if (err instanceof Errors) {
            res.status(err.code).json({ code: err.code, message: err.message });
        }
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

productController.getProductsForCoupon = async (req: Request, res: Response) => {
    try {
        const { page, limit, order, search } = req.query;
        const inquiry: ProductInquiry = {
            order: String(order),
            page: Number(page),
            limit: Number(limit),
        };
        if (search) inquiry.search = String(search);

        const result = await productService.getProductsForCoupon(
            req.params.couponId,
            inquiry
        );
        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log('Error, getProductsForCoupon', err);
        if (err instanceof Errors) {
            res.status(err.code).json({ code: err.code, message: err.message });
        } else res.status(Errors.standard.code).json(Errors.standard);
    }
};
productController.getProduct = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log('getProduct');
        const { id } = req.params;
        const member = req.member ?? null,
            result = await productService.getProduct(member, id as string)
        res.status(HttpCode.OK).json(result)
    } catch (err) {
        console.log('Error, getProduct', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
}






// store products
productController.getStoreProducts = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const result = await productService.getStoreProducts(
            req.member._id
        );

        res.status(200).json(result);
    } catch (err) {
        console.log('Error, productController', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

productController.createNewProduct = async (req: AuthenticatedRequest, res: Response) => {
    try {
        if (!req.files?.length)
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

        const data: ProductInput = req.body;
        data.productImages = req.files?.map(ele => {
            return ele.path;
        });

        const product = await productService.createNewProduct(data, req.member._id);

        res.status(HttpCode.CREATED).json({ product });
    } catch (err) {
        console.log('Error, createNewProduct', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

productController.updateStoreProduct = async (req: AuthenticatedRequest, res: Response) => {
    try {
        const {
            couponId,
            productName,
            productPrice,
            productLeftCount,
            productDesc,
            productStatus,
        } = req.body;
        const input: StoreProductUpdateInput = {
            couponId,
            productName,
            productPrice,
            productLeftCount,
            productDesc,
            productStatus,
        };

        const product = await productService.updateStoreProduct(
            req.member._id,
            req.params.id as string,
            input
        );
        res.status(HttpCode.OK).json({ product });
    } catch (err) {
        console.log('Error, updateStoreProduct', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

export default productController;  
