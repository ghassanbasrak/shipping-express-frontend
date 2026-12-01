import _ from "@lodash";
import { PartialDeep } from "type-fest";
import ITransaction from "./ITransaction";
import { depositTransactionTypes } from "../Utils";
const TransactionModel = (data: PartialDeep<ITransaction> = {}): ITransaction =>
  _.defaultsDeep({}, data, {
    userId: "",
    user: null,
    type: "deposit",
    relatedBalance: "wallet",
    operationType: depositTransactionTypes.adjustment,
    amount: 0,
    notes: "",
    applyTax: !data.id,
  });
export const transactionEditableFields = [
  "type",
  "relatedBalance",
  "operationType",
  "amount",
  "notes",
  "userId",
  "applyTax",
];
export default TransactionModel;
