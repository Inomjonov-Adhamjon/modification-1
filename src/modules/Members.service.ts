
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { ApiLoginInput, LoginInput, Member, MemberInput, MemberUpdateInput, ProfileUpdateInput, SignupInput, Store, StoreInput } from "../libs/types/member";
import MemberModel from "../schema/Member.model";
import * as bcrypt from "bcryptjs";
import StoreModel from "../schema/Store.model";
import { StoreStatus } from "../libs/enums/store.enum";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { Types } from "mongoose";

class MemberService {
    private readonly memberModel;
    private readonly storeModel;
    constructor() {
        this.memberModel = MemberModel;
        this.storeModel = StoreModel;
    }

    // ==================== Signup ====================
    public async signup(input: SignupInput): Promise<Member | Store> {

        try {
            if (input.memberType === MemberType.SHOP) {

                if (!input.storeName || !input.storeType || !input.storePhone || !input.storePassword) {
                    throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
                }

                const salt = await bcrypt.genSalt();
                input.storePassword = await bcrypt.hash(input.storePassword, salt);
                const result = await this.storeModel.create(input);

                result.storePassword = "";
                return result as unknown as Store;
            } else {

                const salt = await bcrypt.genSalt();
                input.memberPassword = await bcrypt.hash(input.memberPassword, salt);

                const result = await this.memberModel.create(input);

                result.memberPassword = "";
                return result as unknown as Member;
            }
        } catch (err) {
            console.log("Error: model:signup", err)
            throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
        };
    }


    // ==================== Login ====================
    public async login(input: ApiLoginInput): Promise<Member | Store> {

        // Postman and other API clients can accidentally include leading or
        // trailing whitespace in a name. Store one normalized value for lookup.
        const memberName = input.memberType === MemberType.USER
            ? input.memberName?.trim()
            : undefined;
        const storeName = input.memberType === MemberType.SHOP
            ? input.storeName?.trim()
            : undefined;

        if (input.memberType === MemberType.SHOP) {

            const store = await this.storeModel
                .findOne(
                    { storeName },
                    { storeName: 1, storePassword: 1 }

                )
                .exec();

            if (!store) {
                throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
            }

            const isMatch = await bcrypt.compare(
                input.storePassword,
                store.storePassword
            );

            if (!isMatch) {
                throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
            }

            return await this.storeModel
                .findById(store._id)
                .lean()
                .exec() as unknown as Store;
            // ===== member =====
        } else if (input.memberType === MemberType.USER) {

            const member = await this.memberModel
                .findOne({ memberName, memberStatus: { $ne: MemberStatus.DELETE } },
                    { memberName: 1, memberPassword: 1, memberStatus: 1 }
                )
                .exec();

            if (!member) {
                throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
            } else if (member.memberStatus === MemberStatus.BLOCK) {
                throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);
            }

            const isMatch = await bcrypt.compare(
                input.memberPassword,
                member.memberPassword
            );

            if (!isMatch) {
                throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);
            }

            return await this.memberModel
                .findById(member._id)
                .lean()
                .exec() as unknown as Member;

        } else {
            throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRON);
        }
    }

    // ==================== getMemberDetail ====================
    public async getMemberDetail(
        identity: { _id: string; memberType: MemberType }
    ): Promise<Member | Store> {
        const id = shapeIntoMongooseObjectId(identity._id);

        if (identity.memberType === MemberType.SHOP) {
            const store = await this.storeModel
                .findOne({ _id: id, storeStatus: StoreStatus.ACTIVE })
                .exec();

            if (!store) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
            return store as unknown as Store;
        }

        if (identity.memberType === MemberType.USER) {
            const member = await this.memberModel
                .findOne({ _id: id, memberStatus: MemberStatus.ACTIVE })
                .exec();

            if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
            return member as unknown as Member;
        }

        throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRON);
    }

    // ==================== updateMember ====================
    public async updateMember(
        identity: { _id: string; memberType: MemberType },
        input: ProfileUpdateInput
    ): Promise<Member | Store> {
        const memberId = shapeIntoMongooseObjectId(identity._id);

        const result = identity.memberType === MemberType.USER
            ? await this.memberModel
                .findByIdAndUpdate({ _id: memberId }, input, { new: true, runValidators: true })
                .exec()
            : identity.memberType === MemberType.SHOP
                ? await this.storeModel
                    .findByIdAndUpdate({ _id: memberId }, input, { new: true, runValidators: true })
                    .exec()
                : undefined;

        if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);
        return result as unknown as Member | Store;
    };

    public async getTopStores(): Promise<Store[]> {
        const result = await this.storeModel
            .find({
                storeStatus: StoreStatus.ACTIVE,
                storePoints: { $gt: 0 },
            })
            .sort({ storePoints: -1 })
            .limit(4)
            .exec();

        return result as unknown as Store[];
    }



    // ==================== SSR ====================

    public async processSignup(input: MemberInput): Promise<Member> {
        const exist = await this.memberModel
            .findOne({ memberType: MemberType.ADMIN })
            .exec();
        if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

        const salt = await bcrypt.genSalt();
        input.memberPassword = await bcrypt.hash(input.memberPassword, salt);
        // console.log(input.memberPassword)

        try {
            const result = await this.memberModel.create(input);
            result.memberPassword = "";
            return result as unknown as Member;
        } catch (err) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }


    public async processLogin(input: LoginInput): Promise<Member> {
        const member = await this.memberModel
            .findOne(
                { memberName: input.memberName }, { memberName: 1, memberPassword: 1 }
            )
            .exec();
        if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

        const isMatch = await bcrypt.compare(
            input.memberPassword,
            member.memberPassword
        );
        if (!isMatch) {
            throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD)
        };

        return await this.memberModel.findById(member._id).exec() as unknown as Member;
    }

    // get users
    public async getUsers(): Promise<Member[]> {
        const result = await this.memberModel
            .find({ memberType: MemberType.USER })
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result as unknown as Member[]
    }

    // udate choosen user
    public async updateChosenUser(input: MemberUpdateInput): Promise<Member> {
        const memberId = shapeIntoMongooseObjectId(input._id);
        const { _id, ...updates } = input;
        const result = await this.memberModel
            .findByIdAndUpdate(memberId, updates, { new: true, runValidators: true })
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

        return result as unknown as Member
    }


    // get stores
    public async getStores(): Promise<Store[]> {
        const result = await this.storeModel
            .find({ memberType: MemberType.SHOP })
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result as unknown as Store[]
    }

    public async getActiveStores(): Promise<Store[]> {
        const result = await this.storeModel
            .find({
                memberType: MemberType.SHOP,
                storeStatus: StoreStatus.ACTIVE,
            })
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result as unknown as Store[]
    }

    public async getStoreById(id: string): Promise<Store> {
        if (!Types.ObjectId.isValid(id)) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.INVALID_STORE_ID);
        }

        const result = await this.storeModel
            .findOne({ _id: id, memberType: MemberType.SHOP })
            .select(
                "memberType storeType storeStatus storeName storePhone storeAddress storeDesc storeImage storePoints createdAt updatedAt"
            )
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result as unknown as Store;
    }

    // update choosen store
    public async updateChosenStore(input: { _id: string; storeStatus?: StoreStatus }): Promise<Store> {
        const storeId = shapeIntoMongooseObjectId(input._id);
        const result = await this.storeModel
            .findByIdAndUpdate(storeId, { storeStatus: input.storeStatus }, { new: true, runValidators: true })
            .exec();

        if (!result) throw new Errors(HttpCode.NOT_MODIFIED, Message.UPDATE_FAILED);

        return result as unknown as Store
    }

     public async isStoreActive(storeId: string): Promise<boolean> {
        const store = await this.storeModel
            .findOne({
                _id: storeId,
                memberType: MemberType.SHOP,
                storeStatus: StoreStatus.ACTIVE
            })
            .select("_id")
            .lean()
            .exec();
            

        return store !== null;
    }
}

export default MemberService;
