import { Request, Response } from 'express';
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import ProductService from '../modules/Product.service';
import { AdminRequest } from '../libs/types/member';
import { ProductInput } from '../libs/types/product';


const productService = new ProductService();
const productController: T = {};


productController.getAllProducts = async (req: Request, res: Response) => {
    try {
        console.log('productController');
        res.render('products')

    } catch (err) {
        console.log('Error, productController', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

productController.createNewProduct = async (req: AdminRequest, res: Response) => {
    try {
        console.log('createNewProduct');
        console.log("file", req.file);

        if (!req.files?.length)
            throw new Errors(HttpCode.INTERNAL_SERVER_ERROR, Message.CREATE_FAILED);

        const data: ProductInput = req.body;
        data.productImages = req.files?.map(ele => {
            return ele.path;
        });

        await productService.createNewProduct(data);

        res.send(
            `<script> alert("Successfull creation"); window.location.replace('admin/product/all')</script>`
        );
    } catch (err) {
        console.log('Error, createNewProduct', err);
        const message =
            err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRON;
        res.send(
            `<script> alert("${message}"); window.location.replace('admin/product/all')</script>`
        );

    }
};

productController.updateChosenProduct = async (req: Request, res: Response) => {
    try {
        console.log('productController');

    } catch (err) {
        console.log('Error, productController', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

    }
};

export default productController;  