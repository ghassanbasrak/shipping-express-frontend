import {
  Button,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link as MuiLink,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import IKycRequest from "../models/IKycRequest";
import { kycDocumentKeys, safeHttpUrl, toKycDocumentTitle } from "../Utils";

/** Read-only view of a submission's details and document links. */
export default function KycDocumentsDialog({
  request,
  onClose,
}: {
  request: IKycRequest;
  onClose: () => void;
}) {
  const { t } = useTranslation("kycApp");
  const rows = [
    ["NAME", request.name],
    ["NATIONAL_SHORT_ADDRESS", request.nationalShortAddress],
    ["CR_NUMBER", request.crNumber],
    ["TAX_NUMBER", request.taxNumber],
    ["NOTES", request.notes],
  ].filter(([, value]) => value);
  const documents = kycDocumentKeys.filter((key) => request[key]);
  return (
    <>
      <DialogTitle id="kyc-documents-title">{t("VIEW_DOCUMENTS")}</DialogTitle>
      <DialogContent className="flex flex-col gap-12">
        {rows.map(([key, value]) => (
          <div key={key} className="flex justify-between gap-16">
            <span>{t(key)}</span>
            <strong className="break-words text-end">{value}</strong>
          </div>
        ))}
        {documents.length ? (
          documents.map((key) =>
            safeHttpUrl(request[key]) ? (
              <MuiLink
                key={key}
                href={safeHttpUrl(request[key])}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t(toKycDocumentTitle(key))}
              </MuiLink>
            ) : (
              <div key={key} className="flex justify-between gap-16">
                <span>{t(toKycDocumentTitle(key))}</span>
                <strong className="break-all text-end">{request[key]}</strong>
              </div>
            ),
          )
        ) : (
          <Typography color="text.secondary">{t("NO_DOCUMENTS")}</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("CLOSE")}</Button>
      </DialogActions>
    </>
  );
}
