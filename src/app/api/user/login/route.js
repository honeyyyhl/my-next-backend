import corsHeaders from "@/lib/cors";
import { getClientPromise } from "@/lib/mongodb";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";
const JWT_SECRET = process.env.JWT_SECRET || "mydefaultjwtsecret"; // Use a strong secret in production
const DB_NAME = process.env.DB_NAME || "wad-01";
const ALLOWED_ORIGINS = new Set(
    [
        process.env.CORS_ORIGIN,
        process.env.FRONTEND_ORIGIN,
        "http://localhost:5173",
        "http://localhost:5174",
    ].filter(Boolean)
);

function getCorsHeaders(req) {
    const origin = req.headers.get("origin");
    const fallbackOrigin = process.env.CORS_ORIGIN || "http://localhost:5173";
    const allowedOrigin = origin && ALLOWED_ORIGINS.has(origin) ? origin : fallbackOrigin;
    return {
        ...corsHeaders,
        "Access-Control-Allow-Origin": allowedOrigin,
    };
}

function escapeRegex(input) {
    return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function OPTIONS(req) {
    return new Response(null, {
        status: 200,
        headers: getCorsHeaders(req),
    });
}

export async function POST(req) {
    const responseHeaders = getCorsHeaders(req);
    let data = {};
    try {
        data = await req.json();
    } catch {
        return NextResponse.json(
            { message: "Invalid JSON body" },
            { status: 400, headers: responseHeaders }
        );
    }

    const email = String(data.email ?? data.mail ?? "").trim();
    const username = String(data.username ?? data.userName ?? data.user_name ?? "").trim();
    const identifier = String(data.identifier ?? "").trim();
    const password = String(data.password ?? data.pass ?? "").trim();
    const loginId = (identifier || email || username).trim();

    if (!loginId || !password) {
        return NextResponse.json(
            { message: "Missing login identifier or password" },
            { status: 400, headers: responseHeaders }
        );
    }

    try {
        const client = await getClientPromise();
        const db = client.db(DB_NAME);
        const escaped = escapeRegex(loginId);
        const user = await db.collection("user").findOne({
            $or: [
                { email: { $regex: `^${escaped}$`, $options: "i" } },
                { username: loginId },
            ],
        });
        if (!user) {
            return NextResponse.json(
                { message: "Invalid email or password" },
                { status: 401, headers: responseHeaders }
            );
        }
        const passwordMatch =
            (typeof user.password === "string" && user.password === password) ||
            (typeof user.password === "string" && await bcrypt.compare(password, user.password));
        if (!passwordMatch) {
            return NextResponse.json(
                { message: "Invalid email or password" },
                { status: 401, headers: responseHeaders }
            );
        }

        // Generate JWT
        const token = jwt.sign(
            {
                id: user._id,
                email: user.email,
                username: user.username,
            },
            JWT_SECRET,
            { expiresIn: "7d" }
        );

        // Set JWT as HTTP-only cookie
        const response = NextResponse.json(
            {
                message: "Login successful",
                success: true,
                token,
                user: {
                    id: user._id,
                    email: user.email,
                    username: user.username,
                    firstname: user.firstname,
                    lastname: user.lastname,
                    status: user.status,
                },
            },
            {
                status: 200,
                headers: responseHeaders,
            }
        );
        response.cookies.set("token", token, {
            httpOnly: true,
            sameSite: "lax",
            path: "/",
            maxAge: 60 * 60 * 24 * 7, // 7 days
            secure: process.env.NODE_ENV === "production",
        });
        return response;
    } catch (exception) {
        console.log("exception", exception.toString());
        return NextResponse.json(
            { message: "Internal server error" },
            { status: 500, headers: responseHeaders }
        );
    }
}
