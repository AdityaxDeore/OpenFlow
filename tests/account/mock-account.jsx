"use client";
import { useEffect, useState } from "react";

export function AccountProvider({ children }) { return children; }
export function AccountLink() { return null; }
export function useAccount() {
  const [loading, setLoading] = useState(true);
  useEffect(() => setLoading(false), []);
  return { loading, user: !loading && location.search === "?signed-in" ? { email: "test@example.com" } : null };
}

function request(method) {
  return new Promise((resolve, reject) => {
    window.finishRequest = outcome => {
      if (outcome === "reject") reject(new Error("private diagnostic"));
      else resolve({ error: outcome === "error" ? { message: "Please wait before retrying." } : null });
    };
    window.lastMethod = method;
  });
}

export const auth = { auth: {
  signInWithOtp: () => request("email"),
  signInWithOAuth: () => request("github"),
  signOut: () => request("logout"),
} };
