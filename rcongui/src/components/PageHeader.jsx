import { Typography, Box } from "@mui/material";

export const PageHeader = ({ title, subtitle }) => {
  return (
    <Box mb={3}>
      <Typography variant="h4" component="h1" gutterBottom>
        {title}
      </Typography>
      {subtitle && (
        <Typography variant="body1" color="text.secondary">
          {subtitle}
        </Typography>
      )}
    </Box>
  );
};
