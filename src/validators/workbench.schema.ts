import z from "zod";

import { RecordStatus, WbHeaderStatus } from "../enums/enum.js";

export const headerSchema = z.object({
  wbId: z.string().nonempty("Workbench ID is required"),
  startDate: z.coerce.date("Start Date is required."),
  endDate: z.coerce.date("End Date is required."),
  groupId: z.string().nonempty("Group ID is required"),
  userId: z.string().nonempty("User ID is required"),
  status: z.string().default(WbHeaderStatus.New),
  scopeStatus: z.string().default(WbHeaderStatus.New),
  createdBy: z.string().nonempty("Created By is required"),
  modifiedBy: z.string().nonempty("Modified By is required"),
});

export const workbenchSchema = z.object({
  wbId: z.string().nonempty("Workbench ID is required"),
  transactionDate: z.coerce.date("Transaction Date is required."),
  operationId: z.string().nonempty("Operation ID is required"),
  userId: z.string().nonempty("User ID is required"),
  accountId: z.string().nonempty("Account ID is required"),
  operationType: z.string().nonempty("Operation Type is required"),
  initialAmount: z.coerce
    .number()
    .refine((val) => Number.isFinite(val), {
      message: "Invalid number",
    })
    .refine((val) => Number(val.toFixed(4)) === val, {
      message: "Max 4 decimal places allowed",
    })
    .default(0),
  dataType: z.string().nonempty("Data Type is required"),
  status: z.string().default(RecordStatus.NEW),
  operatingAmount: z.coerce
    .number()
    .refine((val) => Number.isFinite(val), {
      message: "Invalid number",
    })
    .refine((val) => Number(val.toFixed(4)) === val, {
      message: "Max 4 decimal places allowed",
    })
    .default(0),
  endAmount: z.coerce
    .number()
    .refine((val) => Number.isFinite(val), {
      message: "Invalid number",
    })
    .refine((val) => Number(val.toFixed(4)) === val, {
      message: "Max 4 decimal places allowed",
    })
    .default(0),
  transactionType: z.string().nonempty("Workbench ID is required"),
  createdBy: z.string().nonempty("Created By is required"),
  modifiedBy: z.string().nonempty("Modified By is required"),
});

export const createScopeSchema = headerSchema.pick({
  groupId: true,
  startDate: true,
  endDate: true,
  createdBy: true,
  modifiedBy: true,
  userId: true,
});

// export const createHeaderSchema = headerSchema.pick({
//   wbId: true,
//   startDate: true,
//   endDate: true,
//   groupId: true,
//   status: true,
//   createdBy: true,
//   modifiedBy: true,
// });

// export const getHeaderSchema = headerSchema
//   .pick({
//     startDate: true,
//     endDate: true,
//     groupId: true,
//   })
//   .partial({
//     startDate: true,
//     endDate: true,
//   });

// export const getHeaderByIdSchema = headerSchema.pick({
//   wbId: true,
// });

// export const updateHeaderSchema = headerSchema.pick({
//   wbId: true,
//   groupId: true,
//   status: true,
//   modifiedBy: true,
// });

// export const deleteHeaderSchema = headerSchema.pick({
//   wbId: true,
//   groupId: true,
//   modifiedBy: true,
// });

// export const createWorkbenchSchema = workbenchSchema.pick({
//   wbId: true,
//   transactionDate: true,
//   operationId: true,
//   otoperationId: true,
//   accountId: true,
//   initialAmount: true,
//   operatingAmount: true,
//   endAmount: true,
//   transactionType: true,
//   createdBy: true,
//   modifiedBy: true,
// });

// export const updateWorkbenchSchema = z.array(
//   workbenchSchema
//     .pick({
//       wbId: true,
//       transactionDate: true,
//       operationId: true,
//       otoperationId: true,
//       accountId: true,
//       initialAmount: true,
//       operatingAmount: true,
//       endAmount: true,
//       modifiedBy: true,
//     })
//     .partial({
//       transactionDate: true,
//       operationId: true,
//       otoperationId: true,
//       initialAmount: true,
//       operatingAmount: true,
//       endAmount: true,
//       modifiedBy: true,
//     })
//     .refine(
//       (data) => {
//         const hasOp =
//           data.operationId !== undefined && data.operationId !== null;
//         const hasOt =
//           data.otoperationId !== undefined && data.otoperationId !== null;

//         // Exactly one must be defined (true !== false)
//         return hasOp !== hasOt;
//       },
//       {
//         message:
//           "You must provide either operationId or otoperationId, but not both.",
//         path: ["operationId"], // Highlights the error on this field in the response
//       },
//     ),
// );

// export const publishWorkbenchSchema = workbenchSchema.pick({
//   wbId: true,
// });

// export const deleteWorkbenchSchema = workbenchSchema.pick({
//   wbId: true,
// });

// export const deletePublishedWorkbenchSchema = workbenchSchema.pick({
//   wbId: true,
// });

// export const getWorkbenchSchema = workbenchSchema.pick({
//   wbId: true,
// });

// export const getWorkbenchSummarySchema = workbenchSchema.pick({
//   wbId: true,
// });

// export const workbenchEngineSchema = workbenchSchema.pick({
//   wbId: true,
// });

export const updateHeaderSchema = headerSchema
  .pick({
    wbId: true,
    status: true,
    scopeStatus: true,
    modifiedBy: true,
  })
  .partial({
    status: true,
    scopeStatus: true,
  })
  .superRefine((data, ctx) => {
    const hasStatus = !!data.status;
    const hasScopeStatus = !!data.scopeStatus;

    if (hasScopeStatus === hasStatus && hasStatus == null) {
      ctx.addIssue({
        code: "custom",
        path: ["wbId"],
        message: "Either of status or scope status must be provided",
      });
    }
  });

// export const updateHeaderSchema = z.union([
//   z.object({
//     wbId: headerSchema.shape.wbId,
//     status: headerSchema.shape.status,
//   }),
//   z.object({
//     wbId: headerSchema.shape.wbId,
//     scopeStatus: headerSchema.shape.scopeStatus,
//   }),
//   z.object({
//     wbId: headerSchema.shape.wbId,
//     status: headerSchema.shape.status,
//     scopeStatus: headerSchema.shape.scopeStatus,
//   }),
// ]);

export const getHeaderSchema = headerSchema.pick({
  wbId: true,
  userId: true,
});

export const getAllHeaderSchema = headerSchema
  .pick({
    userId: true,
    startDate: true,
    endDate: true,
  })
  .partial({ startDate: true, endDate: true })
  .extend({
    wbIds: headerSchema.shape.wbId.array().optional(),
  })
  .refine(
    (data) => Boolean(data.wbIds) || Boolean(data.startDate && data.endDate),
    {
      message: "Provide either wbId[] or both startDate and endDate",
      path: ["wbIds"],
    },
  );

export const deleteHeaderSchema = headerSchema.pick({
  wbId: true,
  userId: true,
  modifiedBy: true,
});

export const updateWorkbenchSchema = workbenchSchema.array().min(1);

export const deleteWorkbenchSchema = workbenchSchema.pick({
  wbId: true,
  userId: true,
});
