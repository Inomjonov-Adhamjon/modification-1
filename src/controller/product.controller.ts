import { Request, Response } from 'express';
import Errors from "../libs/Errors";
import { T } from "../libs/types/common";
import ProductService from '../modules/Product.service';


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

productController.createNewProduct = async (req: Request, res: Response) => {
    try {
        console.log('createNewProduct');
        res.send("doneee")
    } catch (err) {
        console.log('Error, createNewProduct', err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);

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