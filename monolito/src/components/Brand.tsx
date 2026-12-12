import Image from "next/image";
import { Box, Typography } from "@mui/material";
import { appConfig } from "@/config/appConfig";

export default function Brand({ inverse = false, width = 180 }: { inverse?: boolean; width?: number }) {
  if (appConfig.nomeSistema !== appConfig.marca) {
    return <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
      <Image src={appConfig.simbolo} width={32} height={32} alt="" />
      <Typography sx={{ color: "inherit", fontWeight: 700 }}>{appConfig.nomeSistema}</Typography>
    </Box>;
  }
  return <Image src={inverse ? appConfig.logoDark : appConfig.logo} alt={appConfig.nomeSistema}
    width={1000} height={435} style={{ width, height: "auto", maxWidth: "100%", display: "block" }} />;
}
