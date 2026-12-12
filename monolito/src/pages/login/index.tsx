import Brand from "@/components/Brand";
import { useLogin } from "@/features/auth/useLogin";
import { Box, Button, TextField, Paper, Typography, Grid, FormControlLabel, Checkbox, Link, IconButton } from "@mui/material";
import { Controller } from "react-hook-form";
import TextFieldMask from "@/components/TextFieldMask";
import Loading from "@/components/Loading";
import { theme } from "@/layout/globalStyles/theme";
import { Visibility, VisibilityOff } from "@mui/icons-material";
import { appConfig } from "@/config/appConfig";

export default function LoginPage() {

  const {
    action: {
      login,
      register,
      setIsVisible
    },
    data: {
      isSubmitting,
      isVisible,
      errors,
      control
    }
  } = useLogin();

  return (
    <>
      <Paper elevation={3} sx={{ width: '100%', minHeight: '100dvh', borderRadius: 0, overflow: 'hidden', display: 'flex', flexDirection: { xs: 'column', md: 'row' } }}>
        {/* Left panel - visual */}
        <Box sx={{ width: { xs: '100%', md: '45%' }, background: theme.color.navigation, color: theme.color.white, p: { xs: 4, md: 6 }, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
              <Brand inverse width={320} />
            </Box>
            <Typography variant="body2" sx={{ opacity: 0.9, fontSize: '1.2rem' }}>{appConfig.description}</Typography>
          </Box>

        </Box>

        {/* Right panel - form */}
        <Box sx={{ width: { xs: '100%', md: '55%' }, flex: 1, p: { xs: 3, sm: 5, md: 8 }, background: theme.color.white, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Box sx={{ width: '100%', maxWidth: 420 }}>
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>Bem-vindo de volta!</Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>Faça login para acessar a plataforma</Typography>

            <Box component="form" onSubmit={login} noValidate>
              <Grid container spacing={4}>
                <Controller
                  name="cpf"
                  control={control}
                  render={({ field }) => (
                    <TextFieldMask
                      {...field}
                      error={!!errors.cpf}
                      helperText={errors.cpf?.message}
                      id="cpf"
                      label="CPF"
                      placeholder="000.000.000-00"
                      fullWidth
                      mask="999.999.999-99"
                    />
                  )}
                />
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, width: '100%' }}>

                  <TextField
                    error={!!errors.senha}
                    helperText={errors.senha?.message}
                    id="senha"
                    label={control._formValues?.senha ? "" : "Senha"}
                    placeholder="Digite sua senha"
                    defaultValue=""
                    fullWidth
                    type={isVisible ? "text" : "password"}
                    {...register("senha")}
                  />
                  <IconButton
                    sx={{ marginLeft: '-50px' }}
                    aria-label={
                      isVisible ? 'Ocultar senha' : 'Mostrar senha'
                    }
                    onClick={() => setIsVisible(!isVisible)}
                    edge="end"
                  >
                    {isVisible ? <VisibilityOff /> : <Visibility />}
                  </IconButton>

                </Box>
              </Grid>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 24 }}>
                <FormControlLabel control={<Checkbox />} label="Lembrar-me" />
                <Link href="#" underline="none">Esqueci minha senha</Link>
              </div>

              <Button type="submit" variant="contained" fullWidth sx={{ height: 44 }}>Entrar</Button>
            </Box>

            <Box sx={{ mt: 4, textAlign: 'center' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>© {new Date().getFullYear()} {appConfig.nomeSistema}. Todos os direitos reservados.</Typography>
            </Box>

            <Loading isLoading={isSubmitting} />
          </Box>
        </Box>
      </Paper>
    </>
  );
}
