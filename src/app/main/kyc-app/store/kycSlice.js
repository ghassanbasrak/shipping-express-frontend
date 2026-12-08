import { createSlice } from "@reduxjs/toolkit";
import { rootReducer } from "app/store/lazyLoadedSlices";

export const kycInitialState = {
  userIdFilter: "all",
  page: 0,
  pageSize: 10,
  searchText: "",
  statusFilter: "all",
  userTypeFilter: "all",
};
const valueOf = (event) => event?.target?.value ?? event;
export const kycAppSlice = createSlice({
  name: "kycApp",
  initialState: kycInitialState,
  reducers: {
    resetKyc: () => kycInitialState,
    newKycInstance: {
      reducer: (_, action) => action.payload,
      prepare: (options) => ({
        payload: {
          ...kycInitialState,
          userIdFilter: options?.userIdFilter || "all",
          statusFilter: options?.statusFilter || "all",
        },
      }),
    },
    setKycUserIdFilter: {
      reducer: (state, action) => {
        state.userIdFilter = action.payload || "all";
        state.page = 0;
      },
      prepare: (event) => ({ payload: valueOf(event) || "all" }),
    },
    setKycPage: (state, action) => {
      state.page = action.payload || 0;
    },
    setKycPageSize: (state, action) => {
      state.pageSize = action.payload || 10;
      state.page = 0;
    },
    setKycSearchText: {
      reducer: (state, action) => {
        state.searchText = action.payload;
        state.page = 0;
      },
      prepare: (event) => ({ payload: valueOf(event) || "" }),
    },
    setKycStatusFilter: {
      reducer: (state, action) => {
        state.statusFilter = action.payload;
        state.page = 0;
      },
      prepare: (event) => ({ payload: valueOf(event) || "all" }),
    },
    setKycUserTypeFilter: {
      reducer: (state, action) => {
        state.userTypeFilter = action.payload;
        state.page = 0;
      },
      prepare: (event) => ({ payload: valueOf(event) || "all" }),
    },
  },
  selectors: {
    selectKycFilters: (state) => state,
  },
});
const injectedSlice = kycAppSlice.injectInto(rootReducer);
export const {
  resetKyc,
  newKycInstance,
  setKycUserIdFilter,
  setKycPage,
  setKycPageSize,
  setKycSearchText,
  setKycStatusFilter,
  setKycUserTypeFilter,
} = kycAppSlice.actions;
export const { selectKycFilters } = injectedSlice.selectors;
export default kycAppSlice.reducer;
