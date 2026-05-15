import { styled } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import Breadcrumbs, { breadcrumbsClasses } from "@mui/material/Breadcrumbs";
import NavigateNextRoundedIcon from "@mui/icons-material/NavigateNextRounded";
import { Link, useLocation, useMatches } from "react-router-dom";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import ListItemIcon from "@mui/material/ListItemIcon";
import { Fragment, Children, isValidElement, useMemo, useState } from "react";
import Popper from "@mui/material/Popper";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import Box from "@mui/material/Box";
import { useTranslation } from "react-i18next";
import { useNavMenus } from "@/components/Header/useNavData";

const StyledBreadcrumbs = styled(Breadcrumbs)(({ theme }) => ({
  margin: theme.spacing(1, 0),
  [`& .${breadcrumbsClasses.separator}`]: {
    color: theme.palette.action.disabled,
    margin: 1,
  },
  [`& .${breadcrumbsClasses.ol}`]: {
    alignItems: "center",
  },
}));

const StyledPopper = styled(Popper)(({ theme }) => ({
  border: `1px solid ${theme.palette.divider}`,
  boxShadow: theme.shadows[4],
  backgroundColor: theme.palette.background.paper,
  borderRadius: theme.shape.borderRadius,
  width: "fit-content",
  zIndex: theme.zIndex.modal,
}));

const flattenNavigationTree = (navigationTree) =>
  navigationTree.flatMap((menu) => {
    const links = Array.isArray(menu?.links) ? menu.links : [];
    return menu.name ? [menu, ...links] : links;
  });

const normalizeCrumbNodes = (value) => {
  if (value == null || typeof value === "boolean") {
    return [];
  }

  return Children.toArray(value);
};

const getReactNodeText = (node) => {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(getReactNodeText).join(" ").trim();
  }

  if (isValidElement(node) && node.props?.children) {
    return getReactNodeText(node.props.children);
  }

  return "";
};

const BreadcrumbPopover = ({ text, menu, title, renderButton }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  const menuLinks = Array.isArray(menu?.links) ? menu.links : [];

  const handleClick = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const open = Boolean(anchorEl);
  const id = open ? `breadcrumb-menu-${text}` : undefined;

  if (!menu || menuLinks.length === 0) {
    return null;
  }

  return (
    <Fragment>
      {renderButton({ onClick: handleClick })}
      <StyledPopper
        id={id}
        open={open}
        anchorEl={anchorEl}
        placement="bottom-start"
        sx={{ width: "fit-content" }}
      >
        <ClickAwayListener onClickAway={handleClose}>
          <Box>
            <Box
              sx={{
                borderBottom: (theme) => `1px solid ${theme.palette.divider}`,
                padding: 1,
                fontWeight: 600,
              }}
            >
              {title}
            </Box>
            <List>
              {menuLinks.map((item) => (
                <ListItem key={item.to} disablePadding>
                  <ListItemButton component={Link} to={item.to} onClick={handleClose}>
                    {item.icon && (
                      <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
                    )}
                    <ListItemText primary={item.name} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Box>
        </ClickAwayListener>
      </StyledPopper>
    </Fragment>
  );
};

const BreadcrumbItem = ({ text, isLast, menu, path, popoverTitle }) => {
  const hasChildren = (menu?.links?.length ?? 0) > 1;

  if (isLast || !hasChildren) {
    const isId = text.length > 16;
    if (isLast && isId) {
      return (
        <Typography variant="body1" sx={{ color: "text.primary", fontWeight: 600 }}>
          {text}
        </Typography>
      );
    }

    return (
      <Typography
        component={Link}
        to={path}
        variant="body1"
        sx={{
          color: isLast ? "text.primary" : "inherit",
          fontWeight: isLast ? 600 : 400,
          textDecoration: "none",
          "&:hover": {
            textDecoration: "underline",
          },
        }}
      >
        {text}
      </Typography>
    );
  }

  return (
    <BreadcrumbPopover
      text={text}
      menu={menu}
      title={popoverTitle}
      renderButton={({ onClick }) => (
        <Typography
          variant="body1"
          onClick={onClick}
          sx={{
            cursor: "pointer",
            "&:hover": {
              textDecoration: "underline",
            },
          }}
        >
          {text}
        </Typography>
      )}
    />
  );
};

const NavbarBreadcrumbs = () => {
  const { t } = useTranslation("common");
  const location = useLocation();
  const matches = useMatches();
  const navMenus = useNavMenus();
  const pathnames = location.pathname.split("/").filter(Boolean);

  const navigationItems = useMemo(() => flattenNavigationTree(navMenus), [navMenus]);

  const breadcrumbItems = useMemo(() => {
    const items = [];

    matches.forEach((match) => {
      const crumb = match.handle?.crumb;
      if (!crumb) {
        return;
      }

      const result = crumb(match.data);
      const normalized = normalizeCrumbNodes(result);

      normalized.forEach((node) => {
        const text = getReactNodeText(node).trim();
        if (!text || items.some((item) => item.text === text)) {
          return;
        }

        const navItem = navigationItems.find((candidate) => candidate.name === text) ?? null;
        const to = node?.props?.to ?? navItem?.to ?? location.pathname;

        items.push({
          text,
          path: to,
          menu: navItem?.links ? navItem : null,
        });
      });
    });

    return items;
  }, [location.pathname, matches, navigationItems]);

  if (pathnames.length === 0 || breadcrumbItems.length === 0) {
    return null;
  }

  return (
    <StyledBreadcrumbs
      separator={<NavigateNextRoundedIcon fontSize="small" />}
      aria-label={t("nav.breadcrumb")}
    >
      {breadcrumbItems.map((item, index) => (
        <BreadcrumbItem
          key={`${item.text}-${index}`}
          text={item.text}
          isLast={index === breadcrumbItems.length - 1}
          menu={item.menu}
          path={item.path}
          popoverTitle={t("nav.navigateTo")}
        />
      ))}
    </StyledBreadcrumbs>
  );
};

export default NavbarBreadcrumbs;
