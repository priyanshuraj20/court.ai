import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { ErrorBanner } from '../../components/FeedbackStates';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './api';

export function CitizenNotificationsPage() {
  const queryClient = useQueryClient();

  const notifQuery = useQuery({
    queryKey: ['citizen-notifications'],
    queryFn: listNotifications,
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citizen-notifications'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['citizen-notifications'] });
    },
  });

  const notifications = notifQuery.data?.notifications ?? [];
  const unreadCount = notifQuery.data?.unreadCount ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600">
            Updates from public cases you are tracking.
          </p>
        </div>
        {unreadCount > 0 ? (
          <button
            type="button"
            disabled={markAllMutation.isPending}
            onClick={() => markAllMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
          >
            <CheckCheck className="h-4 w-4 text-[#D4574A]" />
            Mark all read
          </button>
        ) : null}
      </div>

      {notifQuery.isError ? (
        <ErrorBanner message="Unable to load notifications." />
      ) : notifications.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <Bell className="mx-auto h-7 w-7 text-slate-400" />
          <p className="mt-2 text-sm font-medium text-slate-800">No notifications yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Track a public case to receive status and hearing updates here.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-4 p-4 ${
                n.readAt ? 'bg-white' : 'bg-[#FDF6F4]'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.readAt && (
                    <span className="h-2 w-2 rounded-full bg-[#D4574A]" aria-label="Unread" />
                  )}
                  <p className="text-sm font-semibold text-slate-900">{n.title}</p>
                </div>
                <p className="mt-1 text-sm text-slate-700">{n.bodySafe}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
              {!n.readAt && (
                <button
                  type="button"
                  disabled={markOneMutation.isPending}
                  onClick={() => markOneMutation.mutate(n.id)}
                  className="shrink-0 rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
