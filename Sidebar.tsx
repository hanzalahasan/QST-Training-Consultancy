'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  Layers, 
  FileUp, 
  Certificate, 
  Database, 
  ShieldCheck, 
  Settings,
  LogOut
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import styles from './Sidebar.module.css';

const navItems = [
  { label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
  { label: 'Templates', icon: Layers, href: '/templates' },
  { label: 'Import Data', icon: FileUp, href: '/import' },
  { label: 'Generate', icon: Certificate, href: '/generate' },
  { label: 'Certificate DB', icon: Database, href: '/database' },
  { label: 'Verification', icon: ShieldCheck, href: '/verify' },
  { label: 'Settings', icon: Settings, href: '/settings' },
];

export const Sidebar = () => {
  const pathname = usePathname();
  const { user, role, signOut } = useAuth();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.logoArea}>
        <div className={styles.logoMark}>
          <span>Q</span><span style={{ fontSize: '0.7em', opacity: 0.85 }}>ST</span>
        </div>
        <div>
          <span className={styles.logoTitle}>QST</span>
          <span className={styles.logoSub}>Certificate Manager</span>
        </div>
      </div>

      <nav className={styles.nav}>
        <div className={styles.sectionLabel}>Main</div>
        {navItems.slice(0, 4).map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}

        <div className={styles.sectionLabel}>Management</div>
        {navItems.slice(4, 6).map((item) => (
          <NavLink key={item.href} {...item} active={pathname === item.href} />
        ))}

        <div className={styles.sectionLabel}>System</div>
        <NavLink {...navItems[6]} active={pathname === navItems[6].href} />
      </nav>

      <div className={styles.footer}>
        <div className={styles.userCard}>
          <div className={styles.userAvatar}>
            {user?.email?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div className={styles.userInfo}>
            <span className={styles.userName}>{user?.displayName || 'User'}</span>
            <span className={styles.userRole}>{role || 'Staff'}</span>
          </div>
          <button onClick={() => signOut()} className={styles.logoutBtn} title="Sign Out">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
};

const NavLink = ({ label, icon: Icon, href, active }: { label: string, icon: any, href: string, active: boolean }) => (
  <Link 
    href={href}
    className={`${styles.navLink} ${active ? styles.navLinkActive : ''}`}
  >
    <Icon size={18} style={{ flexShrink: 0 }} />
    <span>{label}</span>
  </Link>
);
