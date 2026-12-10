export enum HttpCode {
    OK = 200,
    CREATED = 201,
    NOT_MODIFIED = 304,
    BAD_REQUEST = 400,
    UNAUTHORIZED = 401,
    FORBIDDEN = 403,
    NOT_FOUND = 404,
    INTERNAL_SERVER_ERROR = 500,
}

export enum Message {
    SOMETHING_WENT_WRON = "Something went wrong!",
    NO_DATA_FOUND = "No data is found!",
    CREATE_FAILED = "Create is failed!",
    UPDATE_FAILED = "Update is failed!",

    USED_NICK_PHONE = "You are inserting already used nick or phone!",
    NO_MEMBER_NICK = "No member with that nickname!",
    WRONG_PASSWORD = "Wrong password, please try again!",
    INACTIVE_STORE = "Your store is waiting for approval.",
    NOT_AUTHENTICATED = "NOT_AUTHENTICATED",
    BLOCKED_USER = "BLOCKED_USER",
    INVALID_LOGIN_INPUT = "Provide memberType and the matching name/password fields.",
    USER_ONLY_ORDER = "Only user members can place orders.",
    STORE_ONLY_COUPONS = "Only store owners can manage coupons.",
    INVALID_ORDER_INQUIRY = "Provide a valid page, limit, and order status.",
    INVALID_PRODUCT_ID = "Provide a valid MongoDB ObjectId for product ID.",
    INVALID_STORE_ID = "Provide a valid MongoDB ObjectId for storeId.",
    INVALID_COUPON_INPUT = "Provide valid coupon details.",
    COUPON_NOT_FOUND = "Coupon not found.",
    COUPON_NOT_AVAILABLE = "This coupon is not available for this order.",
    COUPON_MINIMUM_NOT_MET = "The order does not meet the coupon minimum.",
    COUPON_USAGE_LIMIT_REACHED = "This coupon has reached its usage limit.",
    COUPON_ALREADY_USED = "You have already used this coupon.",
    COUPON_PERMANENTLY_DEACTIVATED = "Deactivated coupons cannot be updated or reactivated."
}



class Errors extends Error {
    public code: HttpCode;
    public message: Message;


    static standard = {
        code: HttpCode.INTERNAL_SERVER_ERROR,
        message: Message.SOMETHING_WENT_WRON
    }


    constructor(statusCode: HttpCode, statusMessage: Message) {
        super();
        this.code = statusCode;
        this.message = statusMessage;
    }
};

export default Errors
