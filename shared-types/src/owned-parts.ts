import { z } from "zod";
import {
  ApiSuccessResponseSchema,
  ApiSuccessResponseWithPaginationSchema,
} from "./api-response";
import {
  ColorIdSchema,
  CoercedColorIdSchema,
  OwnedPartSchema,
  PartRefSchema,
} from "./domain";
import { PaginationQuerySchema } from "./pagination";

export const AddOwnedPartRequestSchema = z.object({
  partNum: z.string().min(1),
  colorId: ColorIdSchema,
  quantity: z.number().int().positive(),
});
export type AddOwnedPartRequest = z.infer<typeof AddOwnedPartRequestSchema>;

export const AddSetRequestSchema = z.object({
  setNum: z.string().min(1),
});
export type AddSetRequest = z.infer<typeof AddSetRequestSchema>;

export const OwnedPartsResponseSchema = z.object({
  parts: z.array(OwnedPartSchema),
});
export type OwnedPartsResponse = z.infer<typeof OwnedPartsResponseSchema>;

export const AddOwnedPartResponseSchema = OwnedPartSchema;
export type AddOwnedPartResponse = z.infer<typeof AddOwnedPartResponseSchema>;

export const AddSetResponseSchema = OwnedPartsResponseSchema;
export type AddSetResponse = z.infer<typeof AddSetResponseSchema>;

export const OwnedPartsApiResponseSchema = ApiSuccessResponseSchema(
  OwnedPartsResponseSchema,
);
export type OwnedPartsApiResponse = z.infer<typeof OwnedPartsApiResponseSchema>;

export const AddOwnedPartApiResponseSchema = ApiSuccessResponseSchema(
  AddOwnedPartResponseSchema,
);
export type AddOwnedPartApiResponse = z.infer<
  typeof AddOwnedPartApiResponseSchema
>;

export const AddSetApiResponseSchema =
  ApiSuccessResponseSchema(AddSetResponseSchema);
export type AddSetApiResponse = z.infer<typeof AddSetApiResponseSchema>;

export const OwnedPartDetailSchema = OwnedPartSchema.extend({
  partName: z.string(),
  colorName: z.string(),
  colorRgb: z.string(),
  partCategoryId: z.number().int(),
  partCategoryName: z.string(),
});
export type OwnedPartDetail = z.infer<typeof OwnedPartDetailSchema>;

export const GetOwnedPartsQuerySchema = PaginationQuerySchema.extend({
  search: z.string().optional(),
  partCategoryId: z.coerce.number().int().min(1).optional(),
  colorId: CoercedColorIdSchema.optional(),
});
export type GetOwnedPartsQuery = z.infer<typeof GetOwnedPartsQuerySchema>;

export const GetOwnedPartsDataSchema = z.object({
  items: z.array(OwnedPartDetailSchema),
});
export type GetOwnedPartsData = z.infer<typeof GetOwnedPartsDataSchema>;

export const GetOwnedPartsApiResponseSchema =
  ApiSuccessResponseWithPaginationSchema(GetOwnedPartsDataSchema);
export type GetOwnedPartsApiResponse = z.infer<
  typeof GetOwnedPartsApiResponseSchema
>;

export const OwnedPartsFiltersResponseSchema = z.object({
  colorIds: z.array(ColorIdSchema),
  partCategoryIds: z.array(z.number().int().min(1)),
});
export type OwnedPartsFiltersResponse = z.infer<
  typeof OwnedPartsFiltersResponseSchema
>;

export const OwnedPartsFiltersApiResponseSchema = ApiSuccessResponseSchema(
  OwnedPartsFiltersResponseSchema,
);
export type OwnedPartsFiltersApiResponse = z.infer<
  typeof OwnedPartsFiltersApiResponseSchema
>;

export const UpdateOwnedPartRequestSchema = z
  .object({
    from: PartRefSchema,
    to: OwnedPartSchema,
  })
  .refine((value) => value.from.partNum === value.to.partNum, {
    message: "partNum cannot change via update",
    path: ["to", "partNum"],
  });
export type UpdateOwnedPartRequest = z.infer<
  typeof UpdateOwnedPartRequestSchema
>;

export const UpdateOwnedPartResponseSchema = z.object({
  part: OwnedPartSchema,
  merged: z.boolean(),
});
export type UpdateOwnedPartResponse = z.infer<
  typeof UpdateOwnedPartResponseSchema
>;

export const UpdateOwnedPartApiResponseSchema = ApiSuccessResponseSchema(
  UpdateOwnedPartResponseSchema,
);
export type UpdateOwnedPartApiResponse = z.infer<
  typeof UpdateOwnedPartApiResponseSchema
>;

export const RemoveOwnedPartQuerySchema = z.object({
  partNum: z.string().min(1),
  colorId: CoercedColorIdSchema,
});
export type RemoveOwnedPartQuery = z.infer<typeof RemoveOwnedPartQuerySchema>;

/** Hard cap for a full collection CSV posted as JSON. */
export const OWNED_PARTS_IMPORT_CSV_MAX_LENGTH = 2_000_000;

export const ImportOwnedPartsRequestSchema = z.object({
  csv: z.string().min(1).max(OWNED_PARTS_IMPORT_CSV_MAX_LENGTH),
});
export type ImportOwnedPartsRequest = z.infer<
  typeof ImportOwnedPartsRequestSchema
>;

export const ImportOwnedPartsResponseSchema = z.object({
  importedCount: z.number().int().nonnegative(),
  addedCount: z.number().int().nonnegative(),
  updatedCount: z.number().int().nonnegative(),
});
export type ImportOwnedPartsResponse = z.infer<
  typeof ImportOwnedPartsResponseSchema
>;

export const ImportOwnedPartsApiResponseSchema = ApiSuccessResponseSchema(
  ImportOwnedPartsResponseSchema,
);
export type ImportOwnedPartsApiResponse = z.infer<
  typeof ImportOwnedPartsApiResponseSchema
>;
