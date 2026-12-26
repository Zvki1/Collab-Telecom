import { API_URL } from "../src/config";
import axios from "axios";

export function fetchProfile() {
  return axios.get(`${API_URL}/profile`, {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token")}`,
    },
  });
}
