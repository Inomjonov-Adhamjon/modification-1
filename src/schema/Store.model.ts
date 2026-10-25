import mongoose, { Schema } from 'mongoose';
import { StoreStatus, StoreType } from '../libs/enums/store.enum';
import MemberModel from './Member.model';
// schema first and code based

const storeSchema = new Schema({
    memberId: {
        type: Schema.Types.ObjectId,
        ref: "Member",
        required: true,
        unique: true,
    },
    storeType: {
        type: String,
        enum: StoreType,
    },
    storeStatus: {
        type: String,
        enum: StoreStatus,
        default: StoreStatus.ACTIVE
    },
    storeName: {
        type: String,
        index: { unique: true, sparse: true },
        required: true
    },
    storePhone: {
        type: String,
        index: { unique: true, sparse: true },
        required: true
    },

    storePassword: {
        type: String,
        select: false,
        required: true,
    },

    storeAddress: {
        type: String,
    },
    storeDesc: {
        type: String,
    },

    storeImage: {
        type: String,
    },
},
    { timestamps: true }
);

export default mongoose.model('member', storeSchema)