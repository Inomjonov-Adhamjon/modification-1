import { Request, Response } from 'express';
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import ProductService from '../modules/Product.service';
import { AuthenticatedRequest } from '../libs/types/member';
import { ProductInput } from '../libs/types/product';


const productService = new ProductService();
const productController: T = {};

// SSR

productController.getAllProducts = async (req: Request, res: Response) => {
    try {
        console.log('getAllProducts');
        const data = await productService.getAllProducts();

        res.render('products', { products: data })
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
        const result = await productService.updateChosenProduct(id as string, req.body);

        res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
        console.log('Error, updateChosenProduct', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

// react 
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

export default productController;  
