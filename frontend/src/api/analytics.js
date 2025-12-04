import axiosClient from "./axiosClient";

export async function fetchGroupAnalytics(groupId) {
  const res = await axiosClient.get(`/groups/${groupId}/analytics/`);
  return res.data;
}
