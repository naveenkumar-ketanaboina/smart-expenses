import axiosClient from "./axiosClient";

export async function downloadGroupReport(groupId, month) {
  const params = {};
  if (month) params.month = month;

  const res = await axiosClient.get(`/groups/${groupId}/report/`, {
    params,
    responseType: "blob", // important for file download
  });
  return res;
}
