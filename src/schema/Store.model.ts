import mongoose, { Schema } from 'mongoose';
import { StoreStatus, StoreType } from '../libs/enums/store.enum';
import { MemberType } from '../libs/enums/member.enum';
// schema first and code based

const storeSchema = new Schema({
    memberType: {
        type: String,
        enum: MemberType,
        default: MemberType.SHOP
    },

    storeType: {
        type: String,
        enum: StoreType,
    },
    storeStatus: {
        type: String,
        enum: StoreStatus,
        default: StoreStatus.INACTIVE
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
    storePoints: {
        type: Number,
        default: 0,
    },
},
    { timestamps: true }
);

export default mongoose.model('store', storeSchema)