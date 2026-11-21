import { ObjectId } from "mongoose"
import { ViewGroup } from "../enums/view.enum";
import { MemberType } from "../enums/member.enum";

export interface View {
    _id: ObjectId;
    viewGroup: ViewGroup;
    memberId: ObjectId;
    memberType: MemberType;
    viewRefId: ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export interface ViewInput {
    memberId: ObjectId;
    memberType: MemberType;
    viewRefId: ObjectId;
    viewGroup: ViewGroup
}
