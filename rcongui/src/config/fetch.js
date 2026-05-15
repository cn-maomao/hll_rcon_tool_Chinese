import { toast } from "react-toastify";

const CRCON_API = `${process.env.REACT_APP_API_URL}`;

async function handle_response_status(response) {
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  if (data.failed === true) {
    throw new Error(data.error || "API request failed");
  }
  return data;
}

export async function fetchApi(cmd, options = {}) {
  const { method = "POST", body = null } = options;
  
  const response = await fetch(`${CRCON_API}${cmd}`, {
    method,
    mode: "cors",
    cache: "default",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
    },
    redirect: "follow",
    referrerPolicy: "origin",
    body: body ? JSON.stringify(body) : null,
  });

  return handle_response_status(response);
}

export async function get(path) {
  const response = await fetch(`${CRCON_API}${path}`, {
    method: "GET",
    mode: "cors",
    cache: "default",
    credentials: "include",
    redirect: "follow",
    referrerPolicy: "origin",
  });

  return handle_response_status(response);
}
