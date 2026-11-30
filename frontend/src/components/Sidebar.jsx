import { useState, useEffect } from 'react';
import { navSections } from '../features/shell/fixtures';

function NavItem({ item, isActive, onClick }) {
  const baseClass =
    'flex items-center gap-space-sm min-h-[44px] px-space-md py-space-sm rounded-lg transition-colors font-label-md text-label-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';
  const activeClass = 'bg-primary-container text-on-primary-container font-bold shadow-md';
  const inactiveClass = 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface';
  return (
    <a
      href={`#${item.path}`}
      aria-current={isActive ? 'page' : undefined}
      onClick={(e) => {
        e.preventDefault();
        onClick(item.path);
      }}
      className={`${baseClass} ${isActive ? activeClass : inactiveClass}`}
    >
      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item.icon}</span>
      <span>{item.label}</span>
    </a>
  );
}

function Sidebar({ isOpen, activeRole = 'mahasiswa', onRoleChange, activeNavPath, onNavChange }) {
  const getDefaultPath = (role) => {
    if (role === 'dosen') return 'dasbor-dosen';
    if (role === 'admin') return 'dasbor-admin';
    return 'dasbor-mahasiswa';
  };

  const [internalPath, setInternalPath] = useState(() => activeNavPath || getDefaultPath(activeRole));

  // Sync with activeRole and external activeNavPath
  useEffect(() => {
    if (activeNavPath) {
      setInternalPath(activeNavPath);
    } else {
      setInternalPath(getDefaultPath(activeRole));
    }
  }, [activeRole, activeNavPath]);

  // `z-[45]` menempatkan drawer di atas scrim mobile (`z-30`) namun tetap di
  // bawah Header (`z-50`), sehingga tombol menu di Header tetap bisa diklik
  // untuk menutup drawer.
  const asideClass = `fixed top-16 left-0 bottom-0 w-64 bg-surface-container-low z-[45] flex flex-col border-r border-outline-variant/20 transition-transform duration-300 ${
    isOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'
  }`;

  const handleNavClick = (path) => {
    setInternalPath(path);
    if (onNavChange) {
      onNavChange(path);
    }
    // Only sync role for dedicated dashboard routes
    if (path === 'dasbor-dosen' && activeRole !== 'dosen') {
      onRoleChange && onRoleChange('dosen');
    } else if (path === 'dasbor-mahasiswa' && activeRole !== 'mahasiswa') {
      onRoleChange && onRoleChange('mahasiswa');
    } else if (path === 'dasbor-admin' && activeRole !== 'admin') {
      onRoleChange && onRoleChange('admin');
    }
    // Admin pages don't auto-switch role - let App.jsx handle routing based on activeRole
  };

  // STRICT RBAC FILTERING: Memastikan mahasiswa tidak melihat menu admin/dosen dan sebaliknya
  const getVisibleSections = () => {
    return navSections.filter((section) => {
      if (activeRole === 'mahasiswa') {
        return section.role === 'mahasiswa' || section.role === 'shared';
      }
      if (activeRole === 'dosen') {
        return section.role === 'dosen' || section.role === 'shared';
      }
      if (activeRole === 'admin') {
        return section.role === 'admin';
      }
      return false;
    });
  };

  const visibleSections = getVisibleSections();

  return (
    <aside id="app-sidebar" className={asideClass} aria-hidden={!isOpen} aria-label="Navigasi samping">
      {/* Brand Sub-header */}
      <div className="px-space-md py-space-sm bg-surface-container-lowest/50 border-b border-outline-variant/20 flex flex-col gap-0.5">
        <div className="flex items-center gap-space-xs">
          <span className="material-symbols-outlined text-primary text-[18px]">security</span>
          <span className="font-label-md text-label-md text-on-surface font-bold capitalize">
            Akses: {activeRole}
          </span>
        </div>
        <span className="font-caption text-[11px] text-outline uppercase tracking-wider">
          E-Learning Kampus &bull; RBAC Mode
        </span>
      </div>

      <nav aria-label="Menu utama" className="flex-1 overflow-y-auto py-space-sm px-space-sm flex flex-col gap-space-xs">
        {visibleSections.map((section) => (
          <div key={section.title}>
            <div className="px-space-sm pt-space-sm pb-space-xs font-caption text-caption text-outline uppercase tracking-wider font-semibold">
              {section.title}
            </div>
            {section.items.map((item) => (
              <NavItem
                key={item.path}
                item={item}
                isActive={internalPath === item.path}
                onClick={handleNavClick}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="p-space-md bg-surface-container-lowest/80 flex flex-col gap-space-sm border-t border-outline-variant/20">
        <div className="text-center font-caption text-caption text-outline">
          E-Learning Kampus v2.4 &bull; Standalone LMS
        </div>
        <a
          href="https://helpdesk.kampus.ac.id"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full min-h-[44px] flex items-center justify-center gap-space-xs py-space-xs rounded-lg bg-surface-container-high hover:bg-surface-bright text-secondary hover:text-on-surface transition-colors font-label-sm text-label-sm"
        >
          <span className="material-symbols-outlined text-[16px]">support_agent</span>
          <span>IT Helpdesk Kampus</span>
        </a>
      </div>
    </aside>
  );
}

export default Sidebar;

