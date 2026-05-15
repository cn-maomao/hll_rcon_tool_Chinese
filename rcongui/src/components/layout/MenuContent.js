import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { Link } from "react-router-dom";
import { Collapse } from "@mui/material";
import { useMemo, useState } from "react";
import { useAppStore } from "@/stores/app-state";

const getGroupLinks = (group) => (Array.isArray(group?.links) ? group.links : []);

const NavigationLink = ({ to, icon, text, onClick }) => {
  return (
    <ListItem key={to} onClick={onClick} disablePadding sx={{ display: "block" }}>
      <ListItemButton component={Link} to={to}>
        {icon && <ListItemIcon>{icon}</ListItemIcon>}
        <ListItemText primary={text} />
      </ListItemButton>
    </ListItem>
  );
};

const Group = ({ groupName, icon, level = 1, children }) => {
  const [open, setOpen] = useState(false);

  const handleClick = () => {
    setOpen(!open);
  };

  return (
    <ListItem key={groupName} disablePadding sx={{ display: "block" }}>
      <ListItemButton onClick={handleClick}>
        {icon && <ListItemIcon>{icon}</ListItemIcon>}
        <ListItemText primary={groupName} />
        {open ? <ExpandLessIcon /> : <ExpandMoreIcon />}
      </ListItemButton>
      <Collapse in={open} timeout={"auto"} unmountOnExit>
        <List
          dense
          sx={{ "& .MuiListItemButton-root": { pl: 2 * level } }}
          disablePadding
        >
          {children}
        </List>
      </Collapse>
    </ListItem>
  );
};

export default function MenuContent({ navigationTree, isMobile }) {
  const toggleDrawer = useAppStore((state) => state.toggleDrawer);

  const normalizedNavigationTree = useMemo(
    () => (Array.isArray(navigationTree) ? navigationTree : []),
    [navigationTree]
  );

  const topLevelLinks = useMemo(
    () => normalizedNavigationTree.filter((group) => !("name" in group)),
    [normalizedNavigationTree]
  );

  const groupedLinks = useMemo(
    () => normalizedNavigationTree.filter((group) => "name" in group),
    [normalizedNavigationTree]
  );

  const handleLinkClick = () => {
    if (isMobile) {
      toggleDrawer();
    }
  };

  return (
    <Stack
      sx={{
        flexGrow: 1,
        p: 1,
        justifyContent: "space-between",
        overflow: "hidden",
      }}
    >
      <List dense sx={{ overflowY: "auto" }}>
        {topLevelLinks.map((group, groupIndex) =>
          getGroupLinks(group).map((link) => (
            <NavigationLink
              key={link.to ?? `${groupIndex}-${link.name ?? "link"}`}
              to={link.to}
              text={link.name}
              icon={link.icon}
              onClick={handleLinkClick}
            />
          ))
        )}

        {groupedLinks.map((group, groupIndex) => (
          <Group
            key={group.name ?? `group-${groupIndex}`}
            groupName={group.name}
            icon={group.icon}
          >
            {getGroupLinks(group).map((link) => (
              <NavigationLink
                key={link.to ?? `${group.name ?? groupIndex}-${link.name ?? "link"}`}
                to={link.to}
                text={link.name}
                icon={link.icon}
                onClick={handleLinkClick}
              />
            ))}
          </Group>
        ))}
      </List>
    </Stack>
  );
}
