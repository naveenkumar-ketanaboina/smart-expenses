import axios from "axios";
import axiosClient from "./axiosClient";

const BASE_URL = "http://127.0.0.1:8000/api";

export async function registerUser(username, email, password, displayName) {
  const res = await axios.post(`${BASE_URL}/auth/register/`, {
    username,
    email,
    password,
    display_name: displayName,
  });
  const { access, refresh } = res.data;
  localStorage.setItem("access", access);
  localStorage.setItem("refresh", refresh);
  return res.data;
}

export async function loginUser(username, password) {
  const res = await axios.post(`${BASE_URL}/auth/login/`, {
    username,
    password,
  });
  const { access, refresh } = res.data;
  localStorage.setItem("access", access);
  localStorage.setItem("refresh", refresh);
  return res.data;
}

export function logoutUser() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
}

export async function fetchMe() {
  const res = await axiosClient.get("/auth/me/");
  return res.data;
}
