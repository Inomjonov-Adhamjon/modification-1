import jwt from "jsonwebtoken";
import { AUTH_TIMER } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { MemberType } from "../libs/enums/member.enum";

export interface AuthPayload {
    _id: string;
    memberType: MemberType;
}

class AuthService {
    private readonly secretToken: string;

    constructor() {

        this.secretToken = process.env.SECRET_TOKEN as string;
    }

    public async createToken(payload: AuthPayload): Promise<string> {
        return new Promise((resolve, reject) => {
            jwt.sign(
                payload,
                this.secretToken,
                { expiresIn: `${AUTH_TIMER}h` },
                (err, token) => {
                    if (err || !token) {
                        reject(
                            new Errors(
                                HttpCode.UNAUTHORIZED,
                                Message.CREATE_FAILED
                            )
                        );
                    } else {
                        resolve(token);
                    }
                }
            );
        });
    }

    public async checkAuth(token: string): Promise<AuthPayload> {
        try {
            return jwt.verify(token, this.secretToken) as AuthPayload;
        } catch {
            throw new Errors(
                HttpCode.UNAUTHORIZED,
                Message.NOT_AUTHENTICATED
            );
        }
    }
}

export default AuthService;