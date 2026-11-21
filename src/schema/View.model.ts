import mongoose, { Schema } from "mongoose";
import { ViewGroup } from "../libs/enums/view.enum";
import { MemberType } from "../libs/enums/member.enum";

const viewSchema = new Schema(
    {
        viewGroup: {
            type: String,
            enum: ViewGroup,
            required: true,
        },

        memberId: {
            type: Schema.Types.ObjectId,
            required: true,
        },

        memberType: {
            type: String,
            enum: MemberType,
            required: true,
        },

        viewRefId: {
            type: Schema.Types.ObjectId,
            required: true,
        },
    },
    { timestamps: true }
);

viewSchema.index(
    { memberId: 1, memberType: 1, viewRefId: 1, viewGroup: 1 },
    {
        unique: true,
        // Ignore legacy documents created before viewer identity was stored.
        partialFilterExpression: {
            memberId: { $exists: true },
            memberType: { $exists: true },
        },
    }
);

export default mongoose.model("View", viewSchema);
