import FeatureHeader, {
  FeatureHeaderRow,
  FeatureHeaderHeading,
  FeatureHeaderActions,
} from "app/shared-components/feature-header/FeatureHeader";
import FuseSvgIcon from "@fuse/core/FuseSvgIcon";
import { useTheme } from "@mui/material/styles";
import { Avatar, Button, Typography } from "@mui/material";
import { LoadingButton } from "@mui/lab";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
export default function MerchantHeader({
  title,
  image,
  reference,
  showReference,
  self,
  view,
  canSave,
  busy,
  onSave,
}: {
  title: string;
  image?: string;
  reference?: string;
  showReference?: boolean;
  self: boolean;
  view: boolean;
  canSave: boolean;
  busy: boolean;
  onSave: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation("merchantsApp");
  const { t: tAuth } = useTranslation("ashamcoAuth");
  return (
    <FeatureHeader>
      <div className="flex items-center justify-between gap-8 min-w-0">
        <Typography
          className="flex items-center self-start gap-4 text-12 font-medium hover:underline"
          component={Link}
          role="button"
          to={self ? (view ? "/home" : "/profile") : "/merchants"}
          color="inherit"
        >
          <FuseSvgIcon size={20}>
            {theme.direction === "ltr"
              ? "heroicons-outline:arrow-sm-left"
              : "heroicons-outline:arrow-sm-right"}
          </FuseSvgIcon>
          <span className="flex mx-4 font-medium">
            {t(self ? "MY_ACCOUNT" : "MERCHANTS")}
          </span>
        </Typography>
      </div>
      <FeatureHeaderRow>
        <div className="flex-1 min-w-0">
          <FeatureHeaderHeading
            feature="merchants-app"
            description={self ? t("PROFILE_HEADER_DESCRIPTION") : undefined}
            leading={
              !view && (
                <Avatar src={image} alt={title}>
                  {title?.[0]}
                </Avatar>
              )
            }
          >
            {view ? t(self ? "MY_ACCOUNT" : "MERCHANT_PROFILE") : title}
          </FeatureHeaderHeading>
          {showReference && (
            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Typography
                component="span"
                color="text.secondary"
                className="text-13"
              >
                {t("MERCHANT_REFERENCE")}:
              </Typography>
              <Typography
                component="span"
                dir={reference ? "ltr" : undefined}
                className="text-13 font-semibold font-mono break-all select-all"
                data-testid="merchant-reference"
              >
                {reference || t("REFERENCE_NOT_ASSIGNED")}
              </Typography>
            </div>
          )}
        </div>
        <FeatureHeaderActions>
          {self && view && (
            <Button variant="outlined" component={Link} to="/verify-contacts">
              {tAuth("CONTACT_VERIFICATION")}
            </Button>
          )}
          {!view && canSave && (
            <>
              <LoadingButton
                className="rounded-[10px] shadow-none whitespace-nowrap min-h-44"
                color="primary"
                variant="contained"
                loading={busy}
                onClick={onSave}
                data-testid="save-merchant"
              >
                {t("SAVE")}
              </LoadingButton>
            </>
          )}
        </FeatureHeaderActions>
      </FeatureHeaderRow>
    </FeatureHeader>
  );
}
