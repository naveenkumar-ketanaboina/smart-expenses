import axiosClient from "./axiosClient";

export async function addExpense(groupId, payload) {
  const res = await axiosClient.post(`/groups/${groupId}/expenses/`, payload);
  return res.data;
}
