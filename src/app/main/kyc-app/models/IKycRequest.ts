import type { User } from "src/app/auth/user";
import IAdmin from "../../admins-app/models/IAdmin";

/** A merchant verification (KYC) submission stored as a `type=authorization` request. */
export default interface IKycRequest {
  id: string;
  _id?: string;
  type: string;
  status: string;
  userId?: string;
  user?: User;
  updatedById?: string;
  updatedBy?: IAdmin;
  userType?: string;
  name?: string;
  platform?: string;
  crNumber?: string;
  crUrl?: string;
  taxNumber?: string;
  taxCertificateUrl?: string;
  identityUrl?: string;
  freelanceDocumentUrl?: string;
  ibanCertificateUrl?: string;
  nationalShortAddress?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}
