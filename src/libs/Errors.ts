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
    INACTIVE_STORE = "Store account is not active.",
    NOT_AUTHENTICATED = "NOT_AUTHENTICATED",
    BLOCKED_USER = "BLOCKED_USER",
    INVALID_LOGIN_INPUT = "Provide memberType and the matching name/password fields.",
    USER_ONLY_ORDER = "Only user members can place orders.",
    INVALID_ORDER_INQUIRY = "Provide a valid page, limit, and order status."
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
