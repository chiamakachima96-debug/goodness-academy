import React from 'react';
import {
  User,
  CalendarDays,
  Users,
  CalendarCheck2,
  MessageCircle,
  BarChart3,
  Image as ImageIcon,
  Wallet,
  FileText,
  BookOpen,
  ClipboardCheck,
  Library,
  ArrowLeft,
} from 'lucide-react';
import { getInitials } from '../api.js';

export const QUICK_MODULES = [
  {
    id: 'profile',
    title: 'Profile',
    subtitle: 'View & edit profile',
    bg: '#F0ECFC',
    iconBg: '#5B35D5',
    Icon: User,
  },
  {
    id: 'events',
    title: 'Events',
    subtitle: 'School events',
    bg: '#FFF1E4',
    iconBg: '#F5860A',
    Icon: CalendarDays,
  },
  {
    id: 'staffs',
    title: 'Staffs',
    subtitle: 'Faculty directory',
    bg: '#EAF3FF',
    iconBg: '#247BFF',
    Icon: Users,
  },
  {
    id: 'attendance',
    title: 'Attendance',
    subtitle: 'Check attendance',
    bg: '#E8F8F0',
    iconBg: '#0EA960',
    Icon: CalendarCheck2,
  },
  {
    id: 'chatbox',
    title: 'Chatbox',
    subtitle: 'Message & support',
    bg: '#FDEEF3',
    iconBg: '#F05283',
    Icon: MessageCircle,
  },
  {
    id: 'grades',
    title: 'GradeSheet',
    subtitle: 'View your grades',
    bg: '#FFF8E3',
    iconBg: '#F4B400',
    Icon: BarChart3,
  },
  {
    id: 'gallery',
    title: 'Gallery',
    subtitle: 'Photos & albums',
    bg: '#EBF3FF',
    iconBg: '#1D74F5',
    Icon: ImageIcon,
  },
  {
    id: 'fees',
    title: 'Fees Details',
    subtitle: 'Payments & history',
    bg: '#E6F7F5',
    iconBg: '#0FA697',
    Icon: Wallet,
  },
  {
    id: 'notices',
    title: 'Notices',
    subtitle: 'Latest updates',
    bg: '#F0ECFC',
    iconBg: '#5B35D5',
    Icon: FileText,
    showNewBadge: true,
  },
  {
    id: 'assignments',
    title: 'Assignments',
    subtitle: 'Tasks & submissions',
    bg: '#FFF1E3',
    iconBg: '#F5890A',
    Icon: BookOpen,
  },
  {
    id: 'exams',
    title: 'Exams',
    subtitle: 'Schedule & results',
    bg: '#ECF8EA',
    iconBg: '#49AE3E',
    Icon: ClipboardCheck,
  },
  {
    id: 'library',
    title: 'Library',
    subtitle: 'Books & resources',
    bg: '#ECF4FD',
    iconBg: '#4B9EF4',
    Icon: Library,
  },
];

export function Avatar({ user, size = 44 }) {
  const style = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  if (user?.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={user.full_name || 'User'}
        style={{ ...style, objectFit: 'cover' }}
      />
    );
  }
  const palette = ['#5B35D5', '#247BFF', '#0EA960', '#F05283', '#F5860A', '#0FA697'];
  const idx = (user?.full_name?.charCodeAt(0) || 0) % palette.length;
  return (
    <div
      style={{
        ...style,
        background: palette[idx],
        color: '#FFFFFF',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: Math.max(12, Math.round(size * 0.34)),
      }}
    >
      {getInitials(user?.full_name)}
    </div>
  );
}

export function ModuleHeader({ title, subtitle, onBack, right }) {
  return (
    <div className="module-header-bar">
      <div className="module-back-group">
        <button className="back-btn" onClick={onBack} aria-label="Back to Home">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h2 className="module-title">{title}</h2>
          {subtitle && <p className="module-subtitle">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}
