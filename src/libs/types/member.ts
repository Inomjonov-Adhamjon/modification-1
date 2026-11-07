import { MemberStatus, MemberType } from "../enums/member.enum";
import { Request } from 'express';
import { Session } from "express-session";
import { ObjectId } from "mongoose"
import { StoreStatus, StoreType } from "../enums/store.enum";

export interface Member {
    memberType: MemberType;
    memberStatus: MemberStatus;
    memberName: string;
    memberPhone: string;
    memberPassword?: string;
    memberAddress?: string;
    memberDesc?: string;
    memberImage?: string;
    memberPoints: number;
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
    memberPoints?: number;

}

export interface Store {
    storeType: StoreType;
    storeStatus?: StoreStatus;
    storeName: string;
    storePassword?: string;
    storePhone: string;
    storeAddress?: string;
    storeDesc?: string;
    storeImage?: string;

}


export interface StoreInput {
    storeStatus?: StoreStatus;
    storeType: StoreType;
    storeName: string;
    storePassword: string;
    storePhone: string;
    storeAddress?: string;
    storeDesc?: string;
    storeImage?: string;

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