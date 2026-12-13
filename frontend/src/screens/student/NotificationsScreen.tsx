import React, { useState, useEffect, useCallback } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { Bell, CheckCheck, Clock, Trash2, X } from "lucide-react-native";
import { useNavigation } from "@react-navigation/native";
import * as Haptics from "expo-haptics";
import { apiService, getErrorMessage } from "../../services/api";
import { Notification } from "../../types";
import { Alert, confirmAction } from "../../utils/dialogs";
import {
  ScreenContainer,
  Header,
  Card,
  Chip,
  Skeleton,
  EmptyState,
} from "../../components/ui";

export const NotificationsScreen = () => {
  const navigation = useNavigation<any>();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const triggerHaptic = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {
      // Ignore on web
    }
  };

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiService.getNotifications();
      setNotifications(Array.isArray(res) ? res : []);
      setError(null);
    } catch (e: any) {
      console.warn("Failed to load notifications:", e.message);
      setError(getErrorMessage(e, "Couldn't load your notifications."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  };

  const handleMarkAsRead = async (notifId: number) => {
    triggerHaptic();
    try {
      setNotifications((prev) =>
        prev.map((n) => (n.notif_id === notifId ? { ...n, status: "read" } : n))
      );
      await apiService.markNotificationRead(notifId);
    } catch (e: any) {
      console.warn("Failed to mark notification as read:", e.message);
      loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    triggerHaptic();
    try {
      setNotifications((prev) => prev.map((n) => ({ ...n, status: "read" })));
      await apiService.markAllNotificationsRead();
    } catch (e: any) {
      console.warn("Failed to mark all as read:", e.message);
      loadNotifications();
    }
  };

  const handleDelete = async (notifId: number) => {
    triggerHaptic();
    const before = notifications;
    setNotifications((prev) => prev.filter((n) => n.notif_id !== notifId));
    try {
      await apiService.deleteNotification(notifId);
    } catch (e: any) {
      setNotifications(before);
      Alert.alert("Couldn't remove it", getErrorMessage(e, "Please try again."));
    }
  };

  const handleClearAll = async () => {
    triggerHaptic();
    const ok = await confirmAction(
      "Clear all notifications?",
      "This removes every notification. It can't be undone.",
      "Clear all"
    );
    if (!ok) return;
    try {
      await apiService.clearNotifications();
      setNotifications([]);
    } catch (e: any) {
      Alert.alert("Couldn't clear", getErrorMessage(e, "Please try again."));
    }
  };

  const unreadCount = notifications.filter((n) => n.status !== "read").length;

  return (
    <ScreenContainer
      refreshing={refreshing}
      onRefresh={handleRefresh}
      className="pt-2"
    >
      <Header
        title="Notifications"
        subtitle={
          unreadCount > 0
            ? `${unreadCount} unread update${unreadCount > 1 ? "s" : ""}`
            : "Budget & milestone alerts"
        }
        onBack={() => {
          triggerHaptic();
          navigation.goBack();
        }}
        backLabel="Back"
        showLogo
        logoSize={60}
        showNotification={false}
        className="mb-1"
      />

      {(notifications.length > 0 || unreadCount > 0) && (
        <View className="flex-row gap-2 mb-3">
          {notifications.length > 0 && (
            <TouchableOpacity
              onPress={handleClearAll}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="flex-row items-center px-3 py-1.5 rounded-full bg-surface border-[1.5px] border-danger"
              accessibilityRole="button"
              accessibilityLabel="Clear all notifications"
            >
              <Trash2 size={13} color="#ba1a1a" />
              <Text className="text-xs font-londrina text-danger ml-1.5">Clear</Text>
            </TouchableOpacity>
          )}
          {unreadCount > 0 && (
            <TouchableOpacity
              onPress={handleMarkAllRead}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              className="flex-row items-center px-3 py-1.5 rounded-full bg-sage-light border-[1.5px] border-primary"
              accessibilityRole="button"
              accessibilityLabel="Mark all notifications as read"
            >
              <CheckCheck size={13} color="#144a32" />
              <Text className="text-xs font-londrina text-primary ml-1.5">
                Read all
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {error && (
        <Card variant="sage" padding="md" className="mb-3">
          <Text className="text-xs text-primary font-londrina">{error}</Text>
        </Card>
      )}

      {loading && notifications.length === 0 ? (
        <View className="gap-2.5 py-2">
          <Skeleton width="100%" height={84} className="rounded-[18px]" />
          <Skeleton width="100%" height={84} className="rounded-[18px]" />
          <Skeleton width="100%" height={84} className="rounded-[18px]" />
        </View>
      ) : notifications.length === 0 && !error ? (
        <Card variant="default" padding="lg" className="my-3">
          <EmptyState
            title="All caught up!"
            description="You have no notifications. You'll be alerted here when a goal is reached, a budget is exceeded, or a withdrawal is recorded."
            icon={<Bell size={30} color="#144a32" />}
          />
        </Card>
      ) : notifications.length === 0 ? null : (
        <View className="gap-2.5">
          {notifications.map((item) => {
            const isUnread = item.status !== "read";
            const dateStr = item.created_at
              ? new Date(item.created_at).toLocaleDateString("en-IN", {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "";

            return (
              <TouchableOpacity
                key={item.notif_id}
                onPress={() => isUnread && handleMarkAsRead(item.notif_id)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}: ${item.message}`}
              >
                <Card variant={isUnread ? "sage" : "default"} padding="md">
                  <View className="flex-row items-start justify-between mb-1">
                    <View className="flex-row items-center flex-1 mr-2">
                      <View
                        className={`w-8 h-8 rounded-full items-center justify-center mr-2.5 border border-primary ${
                          isUnread ? "bg-primary" : "bg-sage-tint"
                        }`}
                      >
                        <Bell
                          size={14}
                          color={isUnread ? "#ffffff" : "#144a32"}
                        />
                      </View>
                      <Text
                        className="text-[16px] flex-1 font-londrina text-primary"
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                    </View>

                    {isUnread && (
                      <Chip
                        label="New"
                        variant="success"
                        className="py-0 px-2 h-5"
                      />
                    )}
                    <TouchableOpacity
                      onPress={() => handleDelete(item.notif_id)}
                      hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      className="ml-2"
                      accessibilityRole="button"
                      accessibilityLabel={`Remove notification: ${item.title}`}
                    >
                      <X size={16} color="#355f4d" />
                    </TouchableOpacity>
                  </View>

                  <Text className="text-xs text-text-secondary font-londrina-light leading-snug pl-10 mb-1.5">
                    {item.message}
                  </Text>

                  {dateStr ? (
                    <View className="flex-row items-center pl-10">
                      <Clock size={11} color="#6b726c" />
                      <Text className="text-xs text-text-muted font-londrina-light ml-1">
                        {dateStr}
                      </Text>
                    </View>
                  ) : null}
                </Card>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
};

export default NotificationsScreen;
