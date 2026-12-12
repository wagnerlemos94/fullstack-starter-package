import Brand from "@/components/Brand";
import DrawerComponent from '../Drawer';
import { Avatar, ListItemButton, ListItemIcon, ListItemText } from '@mui/material';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import { useSession } from 'next-auth/react';
import { theme } from '@/layout/globalStyles/theme';
import ExpandLess from '@mui/icons-material/ExpandLess';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { useState } from 'react';
import { useLogin } from '@/features/auth/useLogin';
import Link from 'next/link';


const HEADER_HEIGHT = 64;

const Head: React.FC = () => {
    const [open, setOpen] = useState(false);
    const { data: session } = useSession();
    const userName = session?.user.name ?? session?.user.username ?? 'usuário';

    const {
        action: { logout },
    } = useLogin();


    return (
        <>
            <header
                style={{
                    width: '100%',
                    height: HEADER_HEIGHT,
                    padding: '0 1.5rem',
                    background: theme.color.navigation,
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    textAlign: 'center',
                    fontWeight: 'bold',
                    fontSize: '1.25rem',
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    zIndex: 1000,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '100%', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', marginLeft: '3.5rem' }}>
                        <Brand inverse width={100} />
                    </div>
                    <div style={{ position: 'relative' }}>

                        <ListItemButton onClick={() => setOpen(!open)} aria-label="Menu da conta" aria-expanded={open} sx={{ color: theme.color.white }}>
                            <Avatar
                                src=""
                                sx={{ width: 30, height: 30, bgcolor: theme.color.primary }}
                            />
                            <span style={{ color: theme.color.white, marginLeft: '0.5rem', textTransform: 'capitalize', fontSize: '0.95rem', maxWidth: '25vw', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {userName}
                            </span>
                            {open ? <ExpandLess /> : <ExpandMore />}
                        </ListItemButton>

                        {open && (
                            <div style={{ position: 'absolute', right: 0, top: '3.2rem', background: theme.color.white, color: theme.color.black, borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.15)', minWidth: 160, zIndex: 1100 }}>
                                <ListItemButton component={Link} href="/minha-conta" onClick={() => setOpen(false)}>
                                    <ListItemIcon sx={{ minWidth: 36, color: 'inherit' }}>
                                        <ManageAccountsOutlinedIcon fontSize="small" />
                                    </ListItemIcon>
                                    <ListItemText primary="Minha conta" />
                                </ListItemButton>
                                <ListItemButton onClick={logout}>
                                    <ListItemIcon sx={{ minWidth: 36, color: 'inherit' }}>
                                        <LogoutOutlinedIcon fontSize="small" />
                                    </ListItemIcon>
                                    <ListItemText primary="Sair" />
                                </ListItemButton>
                            </div>
                        )}
                    </div>
                </div>
                <div
                    style={{
                        position: 'fixed',
                        top: '1rem',
                        left: '1rem',
                    }}
                >
                    <DrawerComponent />
                </div>
            </header>
            {/* Spacer para empurrar o conteúdo para baixo do header fixo */}
            <div style={{ height: HEADER_HEIGHT }} />
        </>
    );
};

export default Head;
