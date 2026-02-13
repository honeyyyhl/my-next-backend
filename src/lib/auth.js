import jwt from "jsonwebtoken";
import cookie from "cookie";
import { ObjectId } from "mongodb";

export function getTokenFromRequest(req) {
  const cookieToken = req.cookies?.get?.("token")?.value;
  if (cookieToken) return cookieToken;

  const authHeader = req.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) return bearerToken;
  }

  const rawCookie = req.headers.get("cookie") || "";
  const { token } = cookie.parse(rawCookie);
  return token || null;
}

function escapeRegex(input) {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildUserQueryFromPayload(payload) {
  const email = String(payload?.email ?? "").trim();
  const username = String(payload?.username ?? "").trim();
  const rawId = payload?.id ? String(payload.id) : "";
  const clauses = [];

  if (rawId && ObjectId.isValid(rawId)) {
    clauses.push({ _id: new ObjectId(rawId) });
  }
  if (email) {
    clauses.push({ email: { $regex: `^${escapeRegex(email)}$`, $options: "i" } });
  }
  if (username) {
    clauses.push({ username });
  }

  if (clauses.length === 0) return null;
  if (clauses.length === 1) return clauses[0];
  return { $or: clauses };
}

export function verifyJWT(req) {
  try {
    const token = getTokenFromRequest(req);
    if (!token) {
      return null;
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || "mydefaultjwtsecret"
    );
    return decoded;
  } catch {
    return null;
  }
}
