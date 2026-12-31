import React, { useCallback, useEffect, useState } from 'react';
import {
  Menu,
  Bell,
  Search,
  X,
  ChevronRight,
  Clock,
  MapPin,
  Home,
  Calendar,
  MessageCircle,
  LayoutGrid,
  ShieldCheck,
  LogOut,
  GraduationCap,
  CheckCheck,
  ArrowRightLeft,
} from 'lucide-react';
import { api, formatEventDateParts, formatNaira, setStoredToken } from './api.js';
import { Avatar, QUICK_MODULES } from './components/PortalConfig.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import {
  ProfileModule,
  AttendanceModule,
  GradesModule,
  AssignmentsModule,
  ExamsModule,
} from './components/AcademicModules.jsx';
import {
  EventsModule,
  StaffsModule,
  FeesModule,
  NoticesModule,
  LibraryModule,
  GalleryModule,
  ChatboxModule,
} from './components/CampusModules.jsx';
import AdminPanel from './components/AdminPanel.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [activeView, setActiveView] = useState('home');
  const [chatTargetId, setChatTargetId] = useState(null);
  const [dashboard, setDashboard] = useState({
    unreadNotifications: 0,
    unreadMessages: 0,
    newNotices: 0,
    upcomingEvents: [],
    stats: {},
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3200);
  }, []);

  const refreshDashboard = useCallback(async () => {
    try {
      const data = await api('/api/dashboard');
      setDashboard(data);
      if (data.user) setUser(data.user);
    } catch {
      // handled silently on background refresh
    }
  }, []);

  useEffect(() => {
    async function boot() {
      try {
        const me = await api('/api/auth/me');
        setUser(me.user);
      } catch {
        const loggedOut = localStorage.getItem('ga_logged_out') === '1';
        if (!loggedOut) {
          try {
            const demo = await api('/api/auth/demo', { method: 'POST', body: { role: 'student' } });
            setStoredToken(demo.token);
            setUser(demo.user);
          } catch {
            setUser(null);
          }
        }
      } finally {
        setBooting(false);
      }
    }
    boot();
  }, []);

  useEffect(() => {
    if (user) refreshDashboard();
  }, [user?.id, refreshDashboard]);

  // Debounced live global search
  useEffect(() => {
    if (!user || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
        setSearchResults(res.results || []);
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery, user]);

  const openNotifications = async () => {
    setNotifOpen(true);
    try {
      const res = await api('/api/notifications');
      setNotifications(res.notifications || []);
    } catch {
      setNotifications([]);
    }
  };

  const markAllRead = async () => {
    await api('/api/notifications/read-all', { method: 'POST' });
    setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
    refreshDashboard();
  };

  const handleNotificationClick = async (n) => {
    await api(`/api/notifications/${n.id}/read`, { method: 'POST' });
    setNotifOpen(false);
    setActiveView(n.link_module || 'home');
    refreshDashboard();
  };

  const handleLogout = async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken(null);
    localStorage.setItem('ga_logged_out', '1');
    setUser(null);
    setActiveView('home');
    setDrawerOpen(false);
  };

  const switchRole = async (role) => {
    try {
      const data = await api('/api/auth/demo', { method: 'POST', body: { role } });
      setStoredToken(data.token);
      localStorage.removeItem('ga_logged_out');
      setUser(data.user);
      setActiveView('home');
      setDrawerOpen(false);
      notify(`Switched to ${role.charAt(0).toUpperCase() + role.slice(1)} Portal`, 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openModule = (id) => {
    setActiveView(id);
    setDrawerOpen(false);
    setSearchOpen(false);
    setSearchQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const startChatWith = (contactId) => {
    setChatTargetId(contactId);
    openModule('chatbox');
  };

  if (booting) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, background: 'var(--brand-gradient)', color: '#FFFFFF' }}>
        <GraduationCap size={42} />
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 22, letterSpacing: '0.04em' }}>GOODNESS ACADEMY</div>
        <div style={{ fontSize: 13.5, opacity: 0.85 }}>Loading portal...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthSuccess={(u) => {
          setUser(u);
          setActiveView('home');
        }}
      />
    );
  }

  const firstName = user.full_name.split(' ')[0].replace(/^(Mr\.|Mrs\.|Miss|Dr\.)$/, user.full_name.split(' ')[1] || user.full_name);
  const portalTitle = user.role === 'admin' ? 'Admin Portal' : user.role === 'teacher' ? 'Teacher Portal' : 'Student Portal';
  const isStaff = user.role === 'teacher' || user.role === 'admin';
  const eventColors = ['purple', 'orange', 'blue', 'green'];

  const renderSidebarContent = () => (
    <>
      <div className="drawer-header">
        <div className="drawer-brand-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <GraduationCap size={20} />
            </div>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 14, letterSpacing: '0.03em' }}>GOODNESS ACADEMY</div>
              <div style={{ fontSize: 11, opacity: 0.85 }}>{portalTitle}</div>
            </div>
          </div>
          {drawerOpen && (
            <button onClick={() => setDrawerOpen(false)} style={{ border: 'none', background: 'rgba(255,255,255,0.18)', color: '#fff', width: 30, height: 30, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <X size={16} />
            </button>
          )}
        </div>
        <div className="drawer-user">
          <Avatar user={user} size={42} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 700, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.full_name}</div>
            <div style={{ fontSize: 11.5, opacity: 0.85 }}>{user.student_id} • {user.grade_level}</div>
          </div>
        </div>
      </div>

      <nav className="drawer-nav">
        <button className={`nav-item ${activeView === 'home' ? 'active' : ''}`} onClick={() => openModule('home')}>
          <Home size={18} /> Home
        </button>
        {isStaff && (
          <button className={`nav-item ${activeView === 'admin' ? 'active' : ''}`} onClick={() => openModule('admin')}>
            <ShieldCheck size={18} /> Management Overview
          </button>
        )}
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', padding: '12px 12px 4px' }}>
          Quick Access
        </div>
        {QUICK_MODULES.map(m => {
          const Icon = m.Icon;
          return (
            <button key={m.id} className={`nav-item ${activeView === m.id ? 'active' : ''}`} onClick={() => openModule(m.id)}>
              <Icon size={17} /> {m.title}
              {m.id === 'notices' && dashboard.newNotices > 0 && <span className="nav-badge">NEW</span>}
              {m.id === 'chatbox' && dashboard.unreadMessages > 0 && <span className="nav-badge red">{dashboard.unreadMessages}</span>}
            </button>
          );
        })}
      </nav>

      <div className="drawer-footer">
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
          <ArrowRightLeft size={12} /> Switch Portal View
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
          {['student', 'teacher', 'admin'].map(r => (
            <button
              key={r}
              onClick={() => switchRole(r)}
              style={{
                border: user.role === r ? '1px solid var(--brand-purple)' : '1px solid var(--border-medium)',
                background: user.role === r ? 'var(--brand-soft)' : '#fff',
                color: user.role === r ? 'var(--brand-purple)' : 'var(--text-secondary)',
                borderRadius: 8,
                padding: '5px 0',
                fontSize: 11.5,
                fontWeight: 700,
                textTransform: 'capitalize',
              }}
            >
              {r}
            </button>
          ))}
        </div>
        <button className="btn-danger-soft" onClick={handleLogout} style={{ justifyContent: 'center', marginTop: 4 }}>
          <LogOut size={15} /> Sign Out
        </button>
      </div>
    </>
  );

  const renderHome = () => (
    <>
      {/* Quick Access 3x4 (mobile) / 4x3 (desktop) Pastel Grid */}
      <section>
        <div className="section-head">
          <h2 className="section-title">Quick Access</h2>
          <button className="section-link" onClick={() => openModule(isStaff ? 'admin' : 'profile')}>
            {isStaff ? 'Management' : 'View All'}
          </button>
        </div>

        <div className="quick-grid">
          {QUICK_MODULES.map(tile => {
            const Icon = tile.Icon;
            return (
              <button
                key={tile.id}
                className="quick-tile"
                style={{ background: tile.bg }}
                onClick={() => openModule(tile.id)}
              >
                {tile.showNewBadge && dashboard.newNotices > 0 && (
                  <span className="tile-new-badge">NEW</span>
                )}
                <div className="tile-icon-circle" style={{ background: tile.iconBg }}>
                  <Icon size={21} strokeWidth={2.2} />
                </div>
                <div className="tile-bottom-row">
                  <div style={{ minWidth: 0 }}>
                    <div className="tile-title">{tile.title}</div>
                    <div className="tile-subtitle">{tile.subtitle}</div>
                  </div>
                  <ChevronRight size={15} className="tile-chevron" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Upcoming Events Card (matching reference design) */}
      <section>
        <div className="section-head">
          <h2 className="section-title">Upcoming Events</h2>
          <button className="section-link" onClick={() => openModule('events')}>
            View Calendar
          </button>
        </div>

        <div className="events-card">
          {(dashboard.upcomingEvents || []).slice(0, 3).map((ev, i) => {
            const dp = formatEventDateParts(ev.event_date);
            const color = eventColors[i % eventColors.length];
            return (
              <div className="event-row" key={ev.id} onClick={() => openModule('events')}>
                <div className={`event-date-box ${color}`}>
                  <span className="event-date-month">{dp.month}</span>
                  <span className="event-date-day">{dp.day}</span>
                  <span className="event-date-dow">{dp.dow}</span>
                </div>
                <div className="event-info">
                  <div className="event-title-row">
                    <div className="event-title">{ev.title}</div>
                    <span className={`status-pill ${color}`}>{ev.status}</span>
                  </div>
                  <div className="event-meta">
                    <Clock size={13} /> {ev.start_time} - {ev.end_time}
                  </div>
                  <div className="event-meta">
                    <MapPin size={13} /> {ev.location}
                  </div>
                </div>
              </div>
            );
          })}
          <div className="events-card-footer">
            <button className="events-view-all-btn" onClick={() => openModule('events')}>
              View All Events
            </button>
          </div>
        </div>
      </section>

      {/* Live Quick Snapshot Strip */}
      <section>
        <div className="section-head">
          <h2 className="section-title">Term Snapshot</h2>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>Second Term 2026</span>
        </div>
        {user.role === 'student' ? (
          <div className="summary-strip">
            <div className="summary-chip" onClick={() => openModule('attendance')} style={{ cursor: 'pointer' }}>
              <div>
                <div className="summary-chip-label">Attendance</div>
                <div className="summary-chip-value" style={{ color: '#0EA960' }}>{dashboard.stats?.attendanceRate ?? 0}%</div>
              </div>
            </div>
            <div className="summary-chip" onClick={() => openModule('grades')} style={{ cursor: 'pointer' }}>
              <div>
                <div className="summary-chip-label">Avg Score</div>
                <div className="summary-chip-value" style={{ color: '#5B35D5' }}>{dashboard.stats?.avgScore ?? 0}%</div>
              </div>
            </div>
            <div className="summary-chip" onClick={() => openModule('assignments')} style={{ cursor: 'pointer' }}>
              <div>
                <div className="summary-chip-label">Due Tasks</div>
                <div className="summary-chip-value" style={{ color: '#F5860A' }}>{dashboard.stats?.pendingAssignments ?? 0}</div>
              </div>
            </div>
            <div className="summary-chip" onClick={() => openModule('fees')} style={{ cursor: 'pointer' }}>
              <div>
                <div className="summary-chip-label">Fee Balance</div>
                <div className="summary-chip-value" style={{ fontSize: 16, color: '#0FA697' }}>{formatNaira(dashboard.stats?.feeBalance ?? 0)}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="summary-strip">
            <div className="summary-chip" onClick={() => openModule('admin')} style={{ cursor: 'pointer' }}>
              <div><div className="summary-chip-label">Students</div><div className="summary-chip-value">{dashboard.stats?.totalStudents ?? 0}</div></div>
            </div>
            <div className="summary-chip" onClick={() => openModule('staffs')} style={{ cursor: 'pointer' }}>
              <div><div className="summary-chip-label">Faculty Staff</div><div className="summary-chip-value">{dashboard.stats?.totalStaff ?? 0}</div></div>
            </div>
            <div className="summary-chip" onClick={() => openModule('assignments')} style={{ cursor: 'pointer' }}>
              <div><div className="summary-chip-label">To Grade</div><div className="summary-chip-value" style={{ color: '#F5860A' }}>{dashboard.stats?.totalSubmissionsPending ?? 0}</div></div>
            </div>
            <div className="summary-chip" onClick={() => openModule('fees')} style={{ cursor: 'pointer' }}>
              <div><div className="summary-chip-label">Fees Collected</div><div className="summary-chip-value" style={{ fontSize: 16, color: '#0EA960' }}>{formatNaira(dashboard.stats?.collectedFees ?? 0)}</div></div>
            </div>
          </div>
        )}
      </section>
    </>
  );

  const renderActiveModule = () => {
    const goHome = () => openModule('home');
    switch (activeView) {
      case 'profile':
        return <ProfileModule user={user} onBack={goHome} onUserUpdated={u => setUser(u)} notify={notify} />;
      case 'events':
        return <EventsModule user={user} onBack={goHome} notify={notify} onRefreshDashboard={refreshDashboard} />;
      case 'staffs':
        return <StaffsModule user={user} onBack={goHome} onStartChat={startChatWith} notify={notify} />;
      case 'attendance':
        return <AttendanceModule user={user} onBack={goHome} notify={notify} />;
      case 'chatbox':
        return <ChatboxModule user={user} initialContactId={chatTargetId} onBack={goHome} notify={notify} onRefreshDashboard={refreshDashboard} />;
      case 'grades':
        return <GradesModule user={user} onBack={goHome} notify={notify} />;
      case 'gallery':
        return <GalleryModule onBack={goHome} notify={notify} />;
      case 'fees':
        return <FeesModule user={user} onBack={goHome} notify={notify} onRefreshDashboard={refreshDashboard} />;
      case 'notices':
        return <NoticesModule user={user} onBack={goHome} notify={notify} onRefreshDashboard={refreshDashboard} />;
      case 'assignments':
        return <AssignmentsModule user={user} onBack={goHome} notify={notify} />;
      case 'exams':
        return <ExamsModule user={user} onBack={goHome} notify={notify} />;
      case 'library':
        return <LibraryModule user={user} onBack={goHome} notify={notify} />;
      case 'admin':
        return <AdminPanel onBack={goHome} onOpenModule={openModule} notify={notify} />;
      default:
        return renderHome();
    }
  };

  return (
    <div className="app-shell">
      {/* Desktop Persistent Sidebar */}
      <aside className="desktop-sidebar">{renderSidebarContent()}</aside>

      {/* Mobile Slide-out Drawer */}
      {drawerOpen && (
        <>
          <div className="drawer-backdrop" onClick={() => setDrawerOpen(false)} />
          <aside className="drawer-panel">{renderSidebarContent()}</aside>
        </>
      )}

      {/* Main Content Area */}
      <main className="main-area">
        {/* Signature Curved Gradient Header */}
        <header className="hero-header">
          <div className="hero-inner">
            <div className="hero-top-bar">
              <div className="hero-left">
                <button className="hero-menu-btn" onClick={() => setDrawerOpen(true)} aria-label="Open menu">
                  <Menu size={22} />
                </button>
                <div className="hero-title-group">
                  <div className="hero-brand-eyebrow">GOODNESS ACADEMY</div>
                  <h1 className="hero-title">{portalTitle}</h1>
                  <div className="hero-greeting">Hello, {firstName} 👋</div>
                  <div className="hero-subgreeting">Have a great day ahead!</div>
                </div>
              </div>

              <div className="hero-actions">
                <span className="role-pill-header" style={{ textTransform: 'capitalize' }}>
                  {user.grade_level} • {user.role}
                </span>
                <button className="notif-btn" onClick={openNotifications} aria-label="Notifications">
                  <Bell size={22} />
                  {dashboard.unreadNotifications > 0 && (
                    <span className="notif-count">{dashboard.unreadNotifications}</span>
                  )}
                </button>
                <button className="avatar-btn" onClick={() => openModule('profile')} aria-label="Profile">
                  {user.avatar_url ? (
                    <img src={user.avatar_url} alt={user.full_name} className="avatar-img" />
                  ) : (
                    <Avatar user={user} size={40} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Floating Search Bar Overlapping Curved Header */}
        <div className="search-float-wrap">
          <div className="search-bar">
            <Search size={19} color="#5B3FE0" strokeWidth={2.4} />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              placeholder="Search anything..."
              aria-label="Global search"
            />
            {searchQuery && (
              <button className="search-clear-btn" onClick={() => { setSearchQuery(''); setSearchResults([]); setSearchOpen(false); }}>
                <X size={14} />
              </button>
            )}
          </div>

          {searchOpen && searchQuery.trim() && (
            <div className="search-dropdown">
              {searchResults.length > 0 ? (
                searchResults.map((r, i) => (
                  <button
                    key={`${r.type}-${r.id}-${i}`}
                    className="search-result-row"
                    onClick={() => openModule(r.module)}
                  >
                    <span className="status-pill purple" style={{ textTransform: 'capitalize' }}>{r.type}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-primary)' }}>{r.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.subtitle}</div>
                    </div>
                  </button>
                ))
              ) : (
                <div style={{ padding: 14, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                  No results found for "{searchQuery}"
                </div>
              )}
            </div>
          )}
        </div>

        {/* Active View Content */}
        <div className="content-wrap" onClick={() => searchOpen && setSearchOpen(false)}>
          {renderActiveModule()}
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="bottom-nav" aria-label="Bottom navigation">
        <button className={`bottom-nav-btn ${activeView === 'home' ? 'active' : ''}`} onClick={() => openModule('home')}>
          <Home size={22} fill={activeView === 'home' ? 'currentColor' : 'none'} />
          <span>Home</span>
        </button>
        <button className={`bottom-nav-btn ${activeView === 'events' ? 'active' : ''}`} onClick={() => openModule('events')}>
          <Calendar size={22} />
          <span>Calendar</span>
        </button>
        <button className={`bottom-nav-btn ${activeView === 'chatbox' ? 'active' : ''}`} onClick={() => openModule('chatbox')}>
          <MessageCircle size={22} />
          {dashboard.unreadMessages > 0 && <span className="bottom-nav-dot">{dashboard.unreadMessages}</span>}
          <span>Messages</span>
        </button>
        <button className={`bottom-nav-btn ${drawerOpen ? 'active' : ''}`} onClick={() => setDrawerOpen(true)}>
          <LayoutGrid size={22} />
          <span>More</span>
        </button>
      </nav>

      {/* Notifications Modal */}
      {notifOpen && (
        <div className="modal-backdrop" onClick={() => setNotifOpen(false)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="modal-head">
              <h3>Notifications</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn-secondary" style={{ fontSize: 12, padding: '6px 10px' }} onClick={markAllRead}>
                  <CheckCheck size={14} /> Mark all read
                </button>
                <button className="btn-secondary" style={{ padding: 6 }} onClick={() => setNotifOpen(false)}><X size={16} /></button>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {notifications.map(n => (
                <button
                  key={n.id}
                  onClick={() => handleNotificationClick(n)}
                  style={{
                    border: '1px solid var(--border-soft)',
                    background: n.is_read ? '#FFFFFF' : '#F3F0FF',
                    borderRadius: 14,
                    padding: '12px 14px',
                    textAlign: 'left',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-primary)' }}>{n.title}</span>
                    {!n.is_read && <span className="status-pill purple">New</span>}
                  </div>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{n.body}</span>
                </button>
              ))}
              {!notifications.length && <p style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>All caught up!</p>}
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
    </div>
  );
}
