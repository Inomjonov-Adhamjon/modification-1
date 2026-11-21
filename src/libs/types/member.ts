import { MemberStatus, MemberType } from "../enums/member.enum";
import { Request } from 'express';
import { Session } from "express-session";
import { ObjectId, Types } from "mongoose"
import { StoreStatus, StoreType } from "../enums/store.enum";

export interface Member {
    _id: Types.ObjectId;
    memberType: MemberType;
    memberStatus: MemberStatus;
    memberName: string;
    memberPhone: string;
    memberPassword?: string;
    memberAddress?: string;
    memberDesc?: string;
    memberImage?: string;
    createdAt: Date;
    updatedAt: Date;

}


export interface MemberInput {
    memberType?: MemberType;
    memberStatus?: MemberStatus;
    memberName: string;
    memberPhone: string;
    memberPassword: string;
    memberAddress?: string;
    memberDesc?: string;
    memberImage?: string;

}

export interface Store {
    _id: Types.ObjectId;
    memberType: MemberType;
    storeType: StoreType;
    storeStatus?: StoreStatus;
    storeName: string;
    storePassword?: string;
    storePhone: string;
    storeAddress?: string;
    storeDesc?: string;
    storeImage?: string;
    storePoints: number

}


export interface StoreInput {
    memberType: MemberType;
    storeStatus?: StoreStatus;
    storeType: StoreType;
    storeName: string;
    storePassword: string;
    storePhone: string;
    storeAddress?: string;
    storeDesc?: string;
    storeImage?: string;
    storePoints?: number


}

export interface LoginInput {
    memberName: string;
    memberPassword: string;
}

export interface AdminRequest extends Request {
    member: Member;
    session: Session & { member: Member };
    file: Express.Multer.File;
    files: Express.Multer.File[];
}

export type ApiLoginInput =
    | {
        memberType: MemberType.USER;
        memberName: string;
        memberPassword: string;
    }
    | {
        memberType: MemberType.SHOP;
        storeName: string;
        storePassword: string;
    };


export interface SignupInput {
    memberType: MemberType;

    // Member fields
    memberName: string;
    memberPhone: string;
    memberPassword: string;
    memberAddress?: string;
    memberDesc?: string;
    memberImage?: string;

    // Store fields
    storeType?: StoreType;
    storeName?: string;
    storePassword?: string;
    storePhone?: string;
    storeAddress?: string;
    storeDesc?: string;
    storeImage?: string;
}

export interface MemberUpdateInput {
    _id: ObjectId;
    memberStatus?: MemberStatus;
    memberName?: string;
    memberPhone?: string;
    memberPassword?: string;
    memberAddress?: string;
    memberDesc?: string;
    memberImage?: string;

}

export interface MemberProfileUpdateInput {
    memberName?: string;
    memberPhone?: string;
    memberAddress?: string;
    memberDesc?: string;
    memberImage?: string;
}

export interface StoreProfileUpdateInput {
    storeName?: string;
    storePhone?: string;
    storeType?: StoreType;
    storeAddress?: string;
    storeDesc?: string;
    storeImage?: string;
}

export type ProfileUpdateInput = MemberProfileUpdateInput | StoreProfileUpdateInput;

export interface AuthIdentity {
    _id: string;
    memberType: MemberType;
}

// A request before authentication may not have an identity attached yet.
export interface ExtendedRequest extends Request {
    member?: AuthIdentity;
    file: Express.Multer.File;
    files: Express.Multer.File[];
}

// Use after verifyAuth has validated the token and attached its identity.
export interface AuthenticatedRequest extends ExtendedRequest {
    member: AuthIdentity;
}
