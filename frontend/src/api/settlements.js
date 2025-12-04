import axiosClient from "./axiosClient";

export async function createSettlement(groupId, payload) {
  const res = await axiosClient.post(`/groups/${groupId}/settlements/`, payload);
  return res.data;
}

export async function autoSettle(groupId) {
  const res = await axiosClient.post(`/groups/${groupId}/settlements/auto/`, {});
  return res.data; // { group, settlements } or { detail }
}
