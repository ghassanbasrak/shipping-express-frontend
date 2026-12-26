import _ from "@lodash";
import { PartialDeep } from "type-fest";
import IState from "./IState";
import { editableLocaleValues } from "../../utils/localeValues";

const StateModel = (data: PartialDeep<IState> = {}) =>
  _.defaultsDeep(
    {},
    { ...data, name: editableLocaleValues(data.name) },
    {
      name: { en: "", ar: "" },
      countryId: "",
      shipmentStates: [],
    },
  );
export const stateDefaultValues = StateModel({});
export const stateEditableFields = ["name", "countryId"];
export default StateModel;
