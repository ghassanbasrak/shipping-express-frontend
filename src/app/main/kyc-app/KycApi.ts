import { apiService as api } from "app/store/apiService";
import type { User } from "src/app/auth/user";
import IKycRequest from "./models/IKycRequest";
import { kycRequestType } from "./Utils";

export const addTagTypes = ["KycRequests", "KycMine", "KycUser"] as const;
const KycApi = api.enhanceEndpoints({ addTagTypes }).injectEndpoints({
  endpoints: (build) => ({
    /** The signed-in merchant's own submissions (backend scopes by account). */
    getMyKyc: build.query<CurrentKycApiResponse, string>({
      query: () => ({
        url: "v1/requests/authorization/current",
      }),
      providesTags: (_, __, userId) => [{ type: "KycMine", id: userId }],
    }),
    getKycRequests: build.query<GetKycApiResponse, GetKycRequestsApiArg>({
      query: (filters) => ({
        url: "v1/requests",
        params: {
          page: filters.page,
          pageSize: filters.pageSize,
          type: kycRequestType,
          ...(filters.searchText ? { search: filters.searchText } : {}),
          ...(filters.statusFilter && filters.statusFilter !== "all"
            ? { status: filters.statusFilter }
            : {}),
          ...(filters.userTypeFilter && filters.userTypeFilter !== "all"
            ? { userType: filters.userTypeFilter }
            : {}),
          ...(filters.userIdFilter && filters.userIdFilter !== "all"
            ? { userId: filters.userIdFilter }
            : {}),
        },
      }),
      providesTags: ["KycRequests"],
    }),
    getKycUser: build.query<User, string>({
      query: (id) => ({ url: `v1/users/${id}` }),
      providesTags: (_, __, id) => [{ type: "KycUser", id }],
    }),
    createKyc: build.mutation<IKycRequest, CreateKycApiArg>({
      query: (body) => ({ url: "v1/requests", method: "POST", data: body }),
      invalidatesTags: ["KycMine", "KycRequests"],
    }),
    setKycStatus: build.mutation<IKycRequest, SetKycStatusApiArg>({
      query: (value) => ({
        url: `v1/requests/${value.id}`,
        method: "PATCH",
        data:
          value.status === "approved"
            ? { status: value.status }
            : { status: value.status, notes: value.notes ?? "" },
      }),
      invalidatesTags: (_, __, value) => [
        "KycRequests",
        ...(value.userId
          ? [{ type: "KycMine" as const, id: value.userId }]
          : (["KycMine"] as const)),
      ],
    }),
  }),
  overrideExisting: false,
});
export default KycApi;
export type CurrentKycApiResponse = {
  status: "none" | "pending" | "approved" | "rejected";
  request: IKycRequest | null;
};
export type GetKycApiResponse = { results: IKycRequest[]; total: number };
export type GetKycRequestsApiArg = {
  page: number;
  pageSize: number;
  searchText?: string;
  statusFilter?: string;
  userTypeFilter?: string;
  userIdFilter?: string;
};
export type CreateKycApiArg = Record<string, string>;
export type SetKycStatusApiArg = {
  id: string;
  status: "approved" | "rejected";
  notes?: string;
  userId?: string;
};
export const {
  useGetMyKycQuery,
  useGetKycRequestsQuery,
  useGetKycUserQuery,
  useCreateKycMutation,
  useSetKycStatusMutation,
} = KycApi;
