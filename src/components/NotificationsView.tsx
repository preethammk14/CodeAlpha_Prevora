import React, { useState } from 'react';
import { CheckCheck, Heart, MessageCircle, UserPlus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import {
  getPostById,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/db';
import { formatRelativeTime } from '../services/utils';
import { NotificationItem, Post, RouteName } from '../types/connectly';
import { Avatar } from './Avatar';
import { EmptyState } from './EmptyState';

interface NotificationsViewProps {
  onNavigate: (name: RouteName, param?: string) => void;
  onOpenPostDetail: (post: Post) => void;
}

export function NotificationsView({
  onNavigate,
  onOpenPostDetail,
}: NotificationsViewProps) {
  const { profile, notifications, unreadCount } = useAuth();
  const { showToast } = useToast();
  const [markingAll, setMarkingAll] = useState(false);

  const handleOpenNotification = async (item: NotificationItem) => {
    if (profile && !item.read) {
      void markNotificationRead(profile.uid, item.id);
    }
    if (item.type === 'follow' || !item.postId) {
      onNavigate('profile', item.actorId);
      return;
    }
    try {
      const post = await getPostById(item.postId);
      if (post) {
        onOpenPostDetail(post);
      } else {
        showToast('That post is no longer available.', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to open post.', 'error');
    }
  };

  const handleMarkAll = async () => {
    if (!profile) return;
    const unreadIds = notifications.filter((n) => !n.read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead(profile.uid, unreadIds);
      showToast('All caught up! Notifications marked as read.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update notifications.', 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  const describeNotification = (item: NotificationItem): string => {
    switch (item.type) {
      case 'follow':
        return 'started following you';
      case 'like':
        return item.postPreviewText
          ? `sparked your post: "${item.postPreviewText}"`
          : 'sparked your post';
      case 'comment':
        return item.postPreviewText
          ? `commented: "${item.postPreviewText}"`
          : 'commented on your post';
    }
  };

  const renderTypeIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'follow':
        return <UserPlus className="w-4 h-4 text-violet-500 dark:text-violet-400" />;
      case 'like':
        return <Heart className="w-4 h-4 text-pink-500 dark:text-pink-400 fill-pink-500" />;
      case 'comment':
        return <MessageCircle className="w-4 h-4 text-orange-500 dark:text-orange-400" />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {unreadCount > 0
              ? `${unreadCount} unread update${unreadCount === 1 ? '' : 's'}`
              : 'You are all caught up'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={markingAll}
            onClick={() => void handleMarkAll()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-xs font-semibold hover:bg-[var(--bg-subtle)] transition-colors whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4" />
            {markingAll ? 'Updating...' : 'Mark all read'}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          illustration="notifications"
          title="Nothing here yet."
          description="When someone joins your orbit, reacts with a spark, or leaves a comment, it will show up right here."
          actionLabel="Explore creators"
          onAction={() => onNavigate('explore')}
        />
      ) : (
        <ul className="rounded-[var(--radius-card)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-soft)] divide-y divide-[var(--border-hairline)] overflow-hidden">
          {notifications.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => void handleOpenNotification(item)}
                className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-[var(--bg-subtle)] ${
                  !item.read ? 'bg-violet-500/8 dark:bg-violet-500/12' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar
                    src={item.actorAvatarUrl}
                    name={item.actorUsername}
                    size="sm"
                    ring={!item.read}
                  />
                  <div className="min-w-0">
                    <p className="text-sm leading-snug break-words">
                      <span className="font-semibold mr-1">@{item.actorUsername}</span>
                      <span className="text-[var(--text-secondary)]">
                        {describeNotification(item)}
                      </span>
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {formatRelativeTime(item.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {renderTypeIcon(item.type)}
                  {!item.read && (
                    <span className="w-2 h-2 rounded-full brand-gradient" aria-label="Unread" />
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
