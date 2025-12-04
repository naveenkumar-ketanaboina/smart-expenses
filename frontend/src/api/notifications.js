import axiosClient from "./axiosClient";

export async function fetchNotifications() {
  const res = await axiosClient.get("/notifications/");
  return res.data;
}

export async function markNotificationsRead() {
  const res = await axiosClient.post("/notifications/mark-read/", {});
  return res.data;
}

export async function sendReminder(groupId, payload) {
  const res = await axiosClient.post(`/groups/${groupId}/reminders/`, payload);
  return res.data;
}
