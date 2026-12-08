import { styled, Theme } from "@mui/material/styles";
import AppContext from "app/AppContext";
import { lazy, memo, ReactNode, Suspense, useContext } from "react";
import { useRoutes } from "react-router-dom";
import { selectFuseCurrentLayoutConfig } from "@fuse/core/FuseSettings/fuseSettingsSlice";
import { Layout1ConfigDefaultsType } from "app/theme-layouts/layout1/Layout1Config";
import FuseSuspense from "@fuse/core/FuseSuspense";
import { useAppSelector } from "app/store/hooks";
import LeftSideLayout1 from "./components/LeftSideLayout1";
import NavbarWrapperLayout1 from "./components/NavbarWrapperLayout1";
import ToolbarLayout1 from "./components/ToolbarLayout1";
import FuseMessage from "@fuse/core/FuseMessage";
import RightSideLayout1 from "./components/RightSideLayout1";
import KycAlert from "src/app/main/kyc-app/shared-components/KycAlert";

const FuseDialog = lazy(() => import("@fuse/core/FuseDialog/FuseDialog"));

const Root = styled("div")(
  ({
    config,
    theme,
  }: {
    config: Layout1ConfigDefaultsType;
    theme?: Theme;
  }) => ({
    backgroundColor: theme.palette.background.default,
    ...(config.mode === "boxed" && {
      clipPath: "inset(0)",
      maxWidth: `${config.containerWidth}px`,
      margin: "0 auto",
      boxShadow:
        "0 4px 6px -1px rgba(21, 11, 34, 0.10), 0 2px 4px -1px rgba(21, 11, 34, 0.06)",
    }),
    ...(config.mode === "container" && {
      "& .container": {
        maxWidth: `${config.containerWidth}px`,
        width: "100%",
        margin: "0 auto",
      },
    }),
  })
);

type Layout1Props = {
  children?: ReactNode;
};

/**
 * The layout 1.
 */
function Layout1(props: Layout1Props) {
  const { children } = props;
  const config = useAppSelector(
    selectFuseCurrentLayoutConfig
  ) as Layout1ConfigDefaultsType;
  const appContext = useContext(AppContext);
  const { routes } = appContext;

  return (
    <Root id="fuse-layout" config={config} className="flex w-full">
      {config.leftSidePanel.display && <LeftSideLayout1 />}

      <div className="flex min-w-0 flex-auto">
        {config.navbar.display && config.navbar.position === "left" && (
          <NavbarWrapperLayout1 />
        )}

        <main
          id="fuse-main"
          className="relative z-10 flex min-h-full min-w-0 flex-auto flex-col"
        >
          {config.toolbar.display && (
            <ToolbarLayout1
              className={config.toolbar.style === "fixed" ? "sticky top-0" : ""}
            />
          )}

          {config.toolbar.display && <KycAlert />}

          <div className="relative z-10 flex min-h-0 flex-auto flex-col">
            <FuseSuspense>{useRoutes(routes)}</FuseSuspense>

            <Suspense>
              <FuseDialog />
            </Suspense>
            {children}
          </div>
        </main>
        <FuseMessage />
        {config.navbar.display && config.navbar.position === "right" && (
          <NavbarWrapperLayout1 />
        )}
      </div>
      {config.rightSidePanel.display && <RightSideLayout1 />}

    </Root>
  );
}

export default memo(Layout1);
