import { createTheme } from "@mui/material/styles";
import { theme } from "./theme";

// O tema MUI e os componentes próprios compartilham os mesmos tokens.
export const muiTheme = createTheme({
  palette: {
    mode: "light",
    primary: { main: theme.color.primary, dark: theme.color.primaryHover, light: theme.color.primaryLight, contrastText: theme.color.white },
    secondary: { main: theme.color.black, contrastText: theme.color.white },
    background: { default: theme.color.background, paper: theme.color.surface },
    text: { primary: theme.color.textPrimary, secondary: theme.color.textSecondary },
    divider: theme.color.divider,
    info: { main: theme.color.info },
    success: { main: theme.color.successHover },
    error: { main: theme.color.dangerHover },
    warning: { main: theme.color.warningHover },
  },
  typography: { fontFamily: 'Arial, Helvetica, sans-serif', button: { textTransform: "none", fontWeight: 600 } },
  shape: { borderRadius: theme.radius.md },
  components: {
    MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { minHeight: 40 } } },
    MuiOutlinedInput: { styleOverrides: { root: { backgroundColor: theme.color.surface, "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.color.border } } } },
    MuiLink: { styleOverrides: { root: { fontWeight: 600 } } },
  },
});
