'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Moon, Sun, Plus } from 'lucide-react';
import styles from './Header.module.css';

export const Header = () => {
  const pathname = usePathname();
  
  const getPageTitle = () => {
    const path = pathname.split('/').pop() || 'Dashboard';
    return path.charAt(0).toUpperCase() + path.slice(1).replace(/-/g, ' ');
  };

  return (
    <header className={styles.header}>
      <div className={styles.breadcrumb}>
        <span className={styles.breadcrumbHome}>QST</span>
        <span className={styles.breadcrumbSep}>/</span>
        <span className={styles.breadcrumbCurrent}>{getPageTitle()}</span>
      </div>

      <div className={styles.actions}>
        <button className={styles.iconBtn} title="Toggle Theme">
          <Moon size={18} />
        </button>
        
        <Link href="/generate" className={styles.btnGold}>
          <Plus size={16} />
          <span>New Certificate</span>
        </Link>
      </div>
    </header>
  );
};
