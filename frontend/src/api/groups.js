import axiosClient from "./axiosClient";

export async function fetchGroups() {
  const res = await axiosClient.get("/groups/");
  return res.data;
}

export async function createGroup(payload) {
  const res = await axiosClient.post("/groups/", payload);
  return res.data;
}

export async function fetchGroupDetail(groupId) {
  const res = await axiosClient.get(`/groups/${groupId}/`);
  return res.data;
}

export async function addGroupMember(groupId, username) {
  const res = await axiosClient.post(`/groups/${groupId}/members/`, {
    username,
  });
  return res.data; // returns updated members array
}