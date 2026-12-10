import { ClientSession, Types } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config";
import { CouponDiscountType, CouponStatus } from "../libs/enums/coupon.enum";
import { MemberType } from "../libs/enums/member.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Coupon, CouponInput, CouponUpdateInput, PublicCoupon } from "../libs/types/coupon";
import { AuthIdentity } from "../libs/types/member";
import CouponModel from "../schema/Coupon.model";
import CouponUsageModel from "../schema/CouponUsage.model";
import StoreModel from "../schema/Store.model";

interface NormalizedCouponInput {
    couponName: string;
    couponDesc?: string;
    couponCode: string;
    couponImage: string[];
    discountType: CouponDiscountType;
    discountValue: number;
    minimumOrderAmount: number;
    startDate: Date;
    expiryDate: Date;
    usageLimit: number;
}

export interface CouponOrderApplication {
    couponId: Types.ObjectId;
    couponCode: string;
    discountAmount: number;
    discountType: CouponDiscountType;
}

const couponInputError = () =>
    new Errors(HttpCode.BAD_REQUEST, Message.INVALID_COUPON_INPUT);

const parseNumber = (value: unknown): number => {
    if (typeof value === "number") return value;
    if (typeof value === "string" && value.trim() !== "") return Number(value);
    return Number.NaN;
};

const roundMoney = (value: number): number =>
    Math.round((value + Number.EPSILON) * 100) / 100;

const toPublicImagePath = (image: string): string => {
    const normalizedImage = image.replace(/\\/g, "/");
    const uploadPath = normalizedImage.match(/(?:^|\/)(uploads\/.+)$/)?.[1];
    if (uploadPath) return `/${uploadPath}`;

    if (/^(?:\/|[A-Za-z]:\/)/.test(normalizedImage)) {
        const filename = normalizedImage.split("/").pop();
        if (filename) return `/uploads/coupons/${filename}`;
    }

    return normalizedImage;
};

const isDuplicateKeyError = (error: unknown): boolean =>
    typeof error === "object" && error !== null && "code" in error &&
    (error as { code?: number }).code === 11000;

const toPublicCoupon = (coupon: Coupon): PublicCoupon => {
    const { usageCount: _usageCount, ...publicCoupon } = coupon;
    return {
        ...publicCoupon,
        couponImage: coupon.couponImage.map(toPublicImagePath),
    };
};

class CouponService {
    private assertStore(member: AuthIdentity): void {
        if (member.memberType !== MemberType.SHOP) {
            throw new Errors(HttpCode.FORBIDDEN, Message.STORE_ONLY_COUPONS);
        }
    }

    private validateCouponInput(input: CouponInput): NormalizedCouponInput {
        const couponName = typeof input?.couponName === "string"
            ? input.couponName.trim()
            : "";
        const couponDesc = input?.couponDesc === undefined
            ? undefined
            : typeof input.couponDesc === "string"
                ? input.couponDesc.trim()
                : null;
        const couponCode = typeof input?.couponCode === "string"
            ? input.couponCode.trim().toUpperCase()
            : "";
        const discountType = input?.discountType;
        const discountValue = input?.discountType === CouponDiscountType.FREE_SHIPPING &&
            (input.discountValue === undefined || input.discountValue === "")
            ? 0
            : parseNumber(input?.discountValue);
        const minimumOrderAmount = parseNumber(input?.minimumOrderAmount);
        const usageLimit = parseNumber(input?.usageLimit);
        const startDate = input?.startDate === undefined
            ? new Date(Number.NaN)
            : new Date(input.startDate);
        const expiryDate = input?.expiryDate === undefined
            ? new Date(Number.NaN)
            : new Date(input.expiryDate);
        const couponImage = input?.couponImage ?? [];

        if (!couponName || couponDesc === null || !couponCode || /\s/.test(couponCode) ||
            !discountType || !Object.values(CouponDiscountType).includes(discountType) ||
            !Number.isFinite(discountValue) || discountValue < 0 ||
            !Number.isFinite(minimumOrderAmount) || minimumOrderAmount < 0 ||
            !Number.isInteger(usageLimit) || usageLimit < 1 ||
            Number.isNaN(startDate.getTime()) || Number.isNaN(expiryDate.getTime()) ||
            startDate >= expiryDate || !Array.isArray(couponImage) ||
            couponImage.length > 5 ||
            couponImage.some(image => typeof image !== "string")) {
            throw couponInputError();
        }

        if (
            (discountType === CouponDiscountType.PERCENTAGE &&
                (discountValue <= 0 || discountValue > 100)) ||
            (discountType === CouponDiscountType.FIXED && discountValue <= 0) ||
            (discountType === CouponDiscountType.FREE_SHIPPING && discountValue !== 0)
        ) {
            throw couponInputError();
        }

        return {
            couponName,
            couponDesc,
            couponCode,
            couponImage,
            discountType,
            discountValue,
            minimumOrderAmount,
            startDate,
            expiryDate,
            usageLimit,
        };
    }

    private validateCouponId(id: string): Types.ObjectId {
        if (!Types.ObjectId.isValid(id)) {
            throw couponInputError();
        }
        return shapeIntoMongooseObjectId(id);
    }

    public async createCoupon(
        member: AuthIdentity,
        input: CouponInput
    ): Promise<Coupon> {
        this.assertStore(member);
        const data = this.validateCouponInput(input);
        if (data.couponImage.length !== 5) throw couponInputError();

        try {
            return await CouponModel.create({
                ...data,
                storeId: shapeIntoMongooseObjectId(member._id),
            }) as unknown as Coupon;
        } catch (error) {
            if (isDuplicateKeyError(error)) throw couponInputError();
            throw error;
        }
    }

    public async getPublicCoupons(): Promise<PublicCoupon[]> {
        const now = new Date();
        const coupons = await CouponModel.find({
            couponStatus: CouponStatus.ACTIVE,
            startDate: { $lte: now },
            expiryDate: { $gte: now },
            $expr: { $lt: ["$usageCount", "$usageLimit"] },
        }).select("-usageCount").sort({ createdAt: -1 }).lean().exec() as unknown as Coupon[];

        return coupons.map(toPublicCoupon);
    }

    public async getPublicCouponById(couponId: string): Promise<PublicCoupon> {
        if (!Types.ObjectId.isValid(couponId)) {
            throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);
        }

        const now = new Date();
        const coupon = await CouponModel.findOne({
            _id: new Types.ObjectId(couponId),
            couponStatus: CouponStatus.ACTIVE,
            startDate: { $lte: now },
            expiryDate: { $gte: now },
            $expr: { $lt: ["$usageCount", "$usageLimit"] },
        }).select("-usageCount").lean().exec() as unknown as Coupon | null;

        if (!coupon) {
            throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);
        }

        return toPublicCoupon(coupon);
    }

    public async getStoreCoupons(member: AuthIdentity): Promise<Coupon[]> {
        this.assertStore(member);
        return CouponModel.find({
            storeId: shapeIntoMongooseObjectId(member._id),
        }).sort({ createdAt: -1 }).exec() as unknown as Promise<Coupon[]>;
    }

    public async getAllCoupons(): Promise<Coupon[]> {
        return CouponModel.find()
            .populate({ path: "storeId", model: StoreModel, select: "storeName" })
            .sort({ createdAt: -1 })
            .exec() as unknown as Promise<Coupon[]>;
    }

    public async countAllCoupons(): Promise<number> {
        return CouponModel.countDocuments().exec();
    }

    public async updateAdminCoupon(
        couponId: string,
        input: CouponUpdateInput
    ): Promise<Coupon> {
        const objectId = this.validateCouponId(couponId);
        const existing = await CouponModel.findById(objectId).exec() as unknown as Coupon | null;
        if (!existing) throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);

        const editableEntries = Object.entries(input ?? {}).filter(
            ([, value]) => value !== undefined
        );
        const allowedFields = new Set([
            "couponName", "couponDesc", "couponCode", "discountType", "discountValue",
            "minimumOrderAmount", "startDate", "expiryDate", "usageLimit", "couponStatus",
        ]);
        if (editableEntries.some(([field]) => !allowedFields.has(field))) throw couponInputError();

        const requestedStatus = input?.couponStatus;
        const changes = Object.fromEntries(
            editableEntries.filter(([field]) => field !== "couponStatus")
        ) as Partial<CouponInput>;
        if (existing.couponStatus === CouponStatus.INACTIVE) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_PERMANENTLY_DEACTIVATED);
        }
        if (requestedStatus !== undefined && requestedStatus !== CouponStatus.INACTIVE) {
            throw couponInputError();
        }
        if (Object.keys(changes).length === 0 && requestedStatus !== CouponStatus.INACTIVE) {
            throw couponInputError();
        }

        const data = this.validateCouponInput({
            couponName: changes.couponName ?? existing.couponName,
            couponDesc: changes.couponDesc ?? existing.couponDesc,
            couponCode: changes.couponCode ?? existing.couponCode,
            couponImage: existing.couponImage,
            discountType: changes.discountType ?? existing.discountType,
            discountValue: changes.discountValue ?? existing.discountValue,
            minimumOrderAmount: changes.minimumOrderAmount ?? existing.minimumOrderAmount,
            startDate: changes.startDate ?? existing.startDate,
            expiryDate: changes.expiryDate ?? existing.expiryDate,
            usageLimit: changes.usageLimit ?? existing.usageLimit,
        });
        if (data.usageLimit < existing.usageCount) throw couponInputError();

        try {
            const updated = await CouponModel.findOneAndUpdate(
                { _id: objectId, couponStatus: CouponStatus.ACTIVE },
                {
                    ...data,
                    ...(requestedStatus === CouponStatus.INACTIVE && {
                        couponStatus: CouponStatus.INACTIVE,
                    }),
                },
                { new: true, runValidators: true }
            ).exec() as unknown as Coupon | null;
            if (!updated) throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);
            return updated;
        } catch (error) {
            if (isDuplicateKeyError(error)) throw couponInputError();
            throw error;
        }
    }

    public async updateCoupon(
        member: AuthIdentity,
        couponId: string,
        input: CouponUpdateInput
    ): Promise<Coupon> {
        this.assertStore(member);
        const objectId = this.validateCouponId(couponId);
        const storeId = shapeIntoMongooseObjectId(member._id);
        const existing = await CouponModel.findOne({ _id: objectId, storeId })
            .exec() as unknown as Coupon | null;

        if (!existing) throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);

        const updateEntries = Object.entries(input ?? {});
        const allowedFields = new Set([
            "couponName",
            "couponDesc",
            "couponCode",
            "couponImage",
            "discountType",
            "discountValue",
            "minimumOrderAmount",
            "startDate",
            "expiryDate",
            "usageLimit",
            "couponStatus",
        ]);
        if (updateEntries.some(([field]) => !allowedFields.has(field))) {
            throw couponInputError();
        }
        const requestedStatus = input?.couponStatus;
        const editableEntries = updateEntries.filter(
            ([field, value]) => field !== "couponStatus" && value !== undefined
        );
        if (existing.couponStatus === CouponStatus.INACTIVE) {
            if (requestedStatus === CouponStatus.INACTIVE && editableEntries.length === 0) {
                return existing;
            }
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_PERMANENTLY_DEACTIVATED);
        }
        if (requestedStatus !== undefined && requestedStatus !== CouponStatus.INACTIVE) {
            throw couponInputError();
        }

        const changes = Object.fromEntries(
            editableEntries
        ) as Partial<CouponInput>;
        if (Object.keys(changes).length === 0 && requestedStatus !== CouponStatus.INACTIVE) {
            throw couponInputError();
        }

        const mergedInput: CouponInput = {
            couponName: changes.couponName ?? existing.couponName,
            couponDesc: changes.couponDesc ?? existing.couponDesc,
            couponCode: changes.couponCode ?? existing.couponCode,
            couponImage: changes.couponImage
                ? [...existing.couponImage, ...changes.couponImage]
                : existing.couponImage,
            discountType: changes.discountType ?? existing.discountType,
            discountValue: changes.discountValue ?? existing.discountValue,
            minimumOrderAmount: changes.minimumOrderAmount ?? existing.minimumOrderAmount,
            startDate: changes.startDate ?? existing.startDate,
            expiryDate: changes.expiryDate ?? existing.expiryDate,
            usageLimit: changes.usageLimit ?? existing.usageLimit,
        };
        const data = this.validateCouponInput(mergedInput);

        if (data.usageLimit < existing.usageCount) {
            throw couponInputError();
        }

        try {
            const updated = await CouponModel.findOneAndUpdate(
                { _id: objectId, storeId, couponStatus: CouponStatus.ACTIVE },
                {
                    ...data,
                    ...(requestedStatus === CouponStatus.INACTIVE && {
                        couponStatus: CouponStatus.INACTIVE,
                    }),
                },
                { new: true, runValidators: true }
            ).exec() as unknown as Coupon | null;

            if (!updated) throw new Errors(HttpCode.NOT_FOUND, Message.COUPON_NOT_FOUND);
            return updated;
        } catch (error) {
            if (isDuplicateKeyError(error)) throw couponInputError();
            throw error;
        }
    }

    public async prepareCouponForOrder(
        storeId: Types.ObjectId,
        memberId: Types.ObjectId,
        couponCode: string,
        subtotal: number,
        delivery: number,
        session: ClientSession
    ): Promise<CouponOrderApplication> {
        const normalizedCode = typeof couponCode === "string"
            ? couponCode.trim().toUpperCase()
            : "";
        if (!normalizedCode) throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_NOT_AVAILABLE);

        const now = new Date();
        const coupon = await CouponModel.findOne({
            storeId,
            couponCode: normalizedCode,
            couponStatus: CouponStatus.ACTIVE,
            startDate: { $lte: now },
            expiryDate: { $gte: now },
        }).session(session).exec();
        if (!coupon) throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_NOT_AVAILABLE);

        if (coupon.usageCount >= coupon.usageLimit) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_USAGE_LIMIT_REACHED);
        }
        if (subtotal < coupon.minimumOrderAmount) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_MINIMUM_NOT_MET);
        }

        const alreadyUsed = await CouponUsageModel.findOne({
            couponId: coupon._id,
            memberId,
        }).session(session).exec();
        if (alreadyUsed) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_ALREADY_USED);
        }

        let discountAmount: number;
        switch (coupon.discountType) {
            case CouponDiscountType.PERCENTAGE:
                discountAmount = Math.min(
                    subtotal,
                    roundMoney(subtotal * coupon.discountValue / 100)
                );
                break;
            case CouponDiscountType.FIXED:
                discountAmount = Math.min(subtotal, roundMoney(coupon.discountValue));
                break;
            case CouponDiscountType.FREE_SHIPPING:
                discountAmount = delivery;
                break;
            default:
                throw couponInputError();
        }

        return {
            couponId: coupon._id,
            couponCode: coupon.couponCode,
            discountAmount,
            discountType: coupon.discountType,
        };
    }

    public async recordCouponUsage(
        application: CouponOrderApplication,
        memberId: Types.ObjectId,
        storeId: Types.ObjectId,
        orderId: Types.ObjectId,
        session: ClientSession
    ): Promise<void> {
        const now = new Date();
        const updatedCoupon = await CouponModel.findOneAndUpdate(
            {
                _id: application.couponId,
                storeId,
                couponStatus: CouponStatus.ACTIVE,
                startDate: { $lte: now },
                expiryDate: { $gte: now },
                $expr: { $lt: ["$usageCount", "$usageLimit"] },
            },
            { $inc: { usageCount: 1 } },
            { new: true, session, runValidators: true }
        ).exec();

        if (!updatedCoupon) {
            throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_USAGE_LIMIT_REACHED);
        }

        try {
            await CouponUsageModel.create([{
                couponId: application.couponId,
                memberId,
                storeId,
                orderId,
                discountAmount: application.discountAmount,
            }], { session });
        } catch (error) {
            if (isDuplicateKeyError(error)) {
                throw new Errors(HttpCode.BAD_REQUEST, Message.COUPON_ALREADY_USED);
            }
            throw error;
        }
    }
}

export default CouponService;
